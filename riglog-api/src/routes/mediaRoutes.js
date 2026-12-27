import express from "express";
import { requireAdmin } from "../middleware/adminAuth.js";
import { ActivityModel } from "../models/activityModel.js";
import {
  getDriveConfigStatus,
  isGoogleDriveConfigured,
  parseDataUrl,
  uploadBufferToDrive,
  updateFileMetadataInDrive,
  getFileFromDrive,
  deleteFileFromDrive,
  listFilesInDriveFolder,
  verifyDriveConnection,
} from "../services/driveService.js";

const router = express.Router();

// Cek status konfigurasi & (opsional) verifikasi koneksi ke folder Google Drive
router.get("/status", async (req, res) => {
  const status = getDriveConfigStatus();
  if (!status.configured) {
    return res.json({
      success: true,
      storage: "google-drive",
      ...status,
      message: "Isi env Google Drive di .env lalu jalankan `npm run gdrive:auth`.",
    });
  }

  if (req.query.verify === "1" || req.query.verify === "true") {
    try {
      const info = await verifyDriveConnection();
      return res.json({
        success: true,
        storage: "google-drive",
        ...status,
        connected: true,
        ...info,
      });
    } catch (err) {
      return res.status(502).json({
        success: false,
        storage: "google-drive",
        ...status,
        connected: false,
        error: err.message || "Gagal terhubung ke Google Drive.",
      });
    }
  }

  return res.json({
    success: true,
    storage: "google-drive",
    ...status,
  });
});

// Ambil daftar semua dokumentasi (menggabungkan multi-foto dengan groupId sama menjadi 1 kartu carousel)
router.get("/list", async (req, res) => {
  try {
    if (!isGoogleDriveConfigured()) {
      return res.status(503).json({
        error:
          "Google Drive belum dikonfigurasi di server. Lengkapi variabel GOOGLE_* di .env.",
      });
    }

    const [{ folder, files }, dbMap] = await Promise.all([
      listFilesInDriveFolder({ pageSize: req.query.limit || 200 }),
      ActivityModel.getAllMap().catch(() => new Map()),
    ]);

    const protocol = req.headers["x-forwarded-proto"] || req.protocol || "http";
    const host = req.get("host") || `localhost:${process.env.PORT || 3000}`;

    const enrichedFiles = files.map((file) => {
      const dbMeta = dbMap.get(file.id);
      return {
        ...file,
        workDate: dbMeta ? dbMeta.workDate || file.workDate : file.workDate,
        endDate: dbMeta ? dbMeta.endDate || file.endDate : file.endDate || "",
        workTime: dbMeta ? dbMeta.workTime || file.workTime : file.workTime,
        location: dbMeta ? dbMeta.location || file.location : file.location,
        duration: dbMeta ? dbMeta.duration || file.duration : file.duration,
        equipmentCategory: dbMeta
          ? dbMeta.equipmentCategory || file.equipmentCategory
          : file.equipmentCategory || "",
        groupId: dbMeta ? dbMeta.groupId || file.groupId : file.groupId || "",
        description: dbMeta
          ? dbMeta.description || file.description
          : file.description,
        status: dbMeta ? dbMeta.status || file.status : file.status || "completed",
        url: `${protocol}://${host}/api/media/${file.id}`,
      };
    });

    // Kelompokkan multi-foto yang memiliki groupId sama ke dalam 1 item kegiatan (carousel)
    const groupedMap = new Map();
    for (const file of enrichedFiles) {
      const key = file.groupId ? `grp:${file.groupId}` : `file:${file.id}`;
      const photoEntry = {
        id: file.id,
        name: file.name,
        url: file.url,
        mimeType: file.mimeType,
        size: file.size,
        webViewLink: file.webViewLink,
        createdTime: file.createdTime,
      };

      if (!groupedMap.has(key)) {
        groupedMap.set(key, {
          ...file,
          photos: [photoEntry],
        });
      } else {
        const existing = groupedMap.get(key);
        existing.photos.push(photoEntry);
        // Pastikan metadata paling lengkap tetap dipakai
        if (!existing.description && file.description) existing.description = file.description;
        if (!existing.location && file.location) existing.location = file.location;
        if (!existing.duration && file.duration) existing.duration = file.duration;
        if (!existing.endDate && file.endDate) existing.endDate = file.endDate;
        if (!existing.equipmentCategory && file.equipmentCategory) {
          existing.equipmentCategory = file.equipmentCategory;
        }
      }
    }

    const activities = Array.from(groupedMap.values())
      .map((item) => {
        // Urutkan foto di dalam carousel dari foto pertama yang diunggah -> terakhir
        const orderedPhotos = [...item.photos].sort(
          (a, b) => new Date(a.createdTime || 0) - new Date(b.createdTime || 0)
        );
        const cover = orderedPhotos[0];
        return {
          ...item,
          id: cover.id,
          name: cover.name,
          url: cover.url,
          mimeType: cover.mimeType,
          size: cover.size,
          webViewLink: cover.webViewLink,
          photos: orderedPhotos,
          photoCount: orderedPhotos.length,
        };
      })
      .sort((a, b) => new Date(b.createdTime || 0) - new Date(a.createdTime || 0));

    return res.json({
      success: true,
      folder,
      count: activities.length,
      totalFiles: enrichedFiles.length,
      data: activities,
    });
  } catch (err) {
    return res.status(err.statusCode || 500).json({
      error: err.message || "Gagal mengambil daftar foto dari Google Drive.",
    });
  }
});

// Upload foto kegiatan ke Google Drive + Neon DB (Admin)
router.post("/upload", requireAdmin, async (req, res) => {
  try {
    if (!isGoogleDriveConfigured()) {
      return res.status(503).json({
        error:
          "Google Drive belum dikonfigurasi di server. Lengkapi variabel GOOGLE_* di .env terlebih dahulu.",
      });
    }

    const {
      dataUrl,
      filename,
      folderPath,
      description,
      workDate,
      endDate,
      workTime,
      location,
      duration,
      equipmentCategory,
      groupId,
      status,
    } = req.body || {};
    const { mimeType, ext, buffer } = parseDataUrl(dataUrl);

    const uploaded = await uploadBufferToDrive({
      buffer,
      filename,
      mimeType,
      ext,
      folderPath,
      description,
      workDate,
      endDate,
      workTime,
      location,
      duration,
      equipmentCategory,
      groupId,
      status,
    });

    await ActivityModel.upsert(uploaded.fileId, {
      filename: uploaded.filename,
      workDate: uploaded.workDate,
      endDate: uploaded.endDate,
      workTime: uploaded.workTime,
      location: uploaded.location,
      duration: uploaded.duration,
      equipmentCategory: uploaded.equipmentCategory,
      groupId: uploaded.groupId,
      description: uploaded.description,
      status: uploaded.status,
    }).catch((e) =>
      console.warn("[Media Upload] Skip DB metadata save:", e.message)
    );

    const protocol = req.headers["x-forwarded-proto"] || req.protocol || "http";
    const host = req.get("host") || `localhost:${process.env.PORT || 3000}`;
    const proxyUrl = `${protocol}://${host}/api/media/${uploaded.fileId}`;

    return res.status(201).json({
      success: true,
      data: {
        ...uploaded,
        url: proxyUrl,
        storage: "google-drive",
      },
    });
  } catch (err) {
    return res.status(err.statusCode || 500).json({
      error: err.message || "Gagal mengunggah file ke Google Drive.",
    });
  }
});

// Update metadata kegiatan (support update sekaligus untuk seluruh foto dalam 1 groupId!)
router.patch("/:fileId", requireAdmin, async (req, res) => {
  try {
    if (!isGoogleDriveConfigured()) {
      return res.status(503).json({
        error: "Google Drive belum dikonfigurasi di server.",
      });
    }

    const { fileId } = req.params;
    if (!fileId || !/^[a-zA-Z0-9_-]{10,}$/.test(fileId)) {
      return res.status(400).json({ error: "Format fileId tidak valid." });
    }

    const {
      workDate,
      endDate,
      workTime,
      location,
      duration,
      equipmentCategory,
      groupId,
      photoIds,
      description,
      status,
    } = req.body || {};

    const targetIds = Array.from(
      new Set(
        Array.isArray(photoIds) && photoIds.length > 0
          ? photoIds.filter((id) => /^[a-zA-Z0-9_-]{10,}$/.test(String(id)))
          : [fileId]
      )
    );
    if (!targetIds.includes(fileId)) targetIds.unshift(fileId);

    const updatedResults = await Promise.all(
      targetIds.map(async (id) => {
        const updatedDrive = await updateFileMetadataInDrive(id, {
          workDate,
          endDate,
          workTime,
          location,
          duration,
          equipmentCategory,
          groupId,
          description,
          status,
        });

        await ActivityModel.upsert(id, {
          filename: updatedDrive.name,
          workDate: updatedDrive.workDate,
          endDate: updatedDrive.endDate,
          workTime: updatedDrive.workTime,
          location: updatedDrive.location,
          duration: updatedDrive.duration,
          equipmentCategory: updatedDrive.equipmentCategory,
          groupId: updatedDrive.groupId || groupId || "",
          description: updatedDrive.description,
          status: updatedDrive.status,
        }).catch((e) =>
          console.warn("[Media Patch] Skip DB metadata save:", e.message)
        );

        return updatedDrive;
      })
    );

    const primary = updatedResults[0];
    const protocol = req.headers["x-forwarded-proto"] || req.protocol || "http";
    const host = req.get("host") || `localhost:${process.env.PORT || 3000}`;

    return res.json({
      success: true,
      updatedCount: updatedResults.length,
      data: {
        ...primary,
        url: `${protocol}://${host}/api/media/${fileId}`,
      },
    });
  } catch (err) {
    const status = err.code === 404 || err.status === 404 ? 404 : 500;
    return res.status(status).json({
      error: err.message || "Gagal memperbarui data kegiatan foto.",
    });
  }
});

// Proxy stream file dari Google Drive agar tampil lancar di semua browser/HP tanpa blokir CORS/cookie
router.get("/:fileId", async (req, res) => {
  try {
    if (!isGoogleDriveConfigured()) {
      return res.status(503).json({
        error: "Google Drive belum dikonfigurasi di server.",
      });
    }

    const { fileId } = req.params;
    if (!fileId || !/^[a-zA-Z0-9_-]{10,}$/.test(fileId)) {
      return res.status(400).json({ error: "Format fileId tidak valid." });
    }

    const { metadata, stream } = await getFileFromDrive(fileId);

    res.setHeader("Content-Type", metadata.mimeType || "application/octet-stream");
    if (metadata.size) {
      res.setHeader("Content-Length", metadata.size);
    }
    res.setHeader(
      "Content-Disposition",
      `inline; filename="${encodeURIComponent(metadata.name || fileId)}"`
    );
    res.setHeader("Cache-Control", "public, max-age=86400, immutable");
    res.removeHeader("Pragma");
    res.removeHeader("Expires");

    stream.on("error", (streamErr) => {
      console.error("[Media Proxy] Stream error:", streamErr.message);
      if (!res.headersSent) {
        res.status(502).json({ error: "Gagal membaca file dari Google Drive." });
      } else {
        res.end();
      }
    });

    stream.pipe(res);
  } catch (err) {
    const status = err.code === 404 || err.status === 404 || err.statusCode === 404 ? 404 : 500;
    return res.status(status).json({
      error: status === 404 ? "File tidak ditemukan di Google Drive." : err.message,
    });
  }
});

// Hapus 1 file atau seluruh foto dalam 1 grup kegiatan di Google Drive + Neon DB (Admin)
router.delete("/:fileId", requireAdmin, async (req, res) => {
  try {
    if (!isGoogleDriveConfigured()) {
      return res.status(503).json({
        error: "Google Drive belum dikonfigurasi di server.",
      });
    }

    const { fileId } = req.params;
    const extraIds = typeof req.query.ids === "string"
      ? req.query.ids
          .split(",")
          .map((s) => s.trim())
          .filter((id) => /^[a-zA-Z0-9_-]{10,}$/.test(id))
      : [];

    const idsToDelete = Array.from(new Set([fileId, ...extraIds]));

    await Promise.all(
      idsToDelete.map(async (id) => {
        try {
          await deleteFileFromDrive(id);
        } catch (err) {
          if (err.code !== 404 && err.status !== 404) throw err;
        }
        await ActivityModel.remove(id).catch(() => {});
      })
    );

    return res.json({
      success: true,
      data: { deleted: true, fileIds: idsToDelete },
    });
  } catch (err) {
    const status = err.code === 404 || err.status === 404 ? 404 : 500;
    return res.status(status).json({
      error: err.message || "Gagal menghapus file dari Google Drive.",
    });
  }
});

export default router;
