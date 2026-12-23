import express from "express";
import { requireAdmin } from "../middleware/adminAuth.js";
import {
  getDriveConfigStatus,
  isGoogleDriveConfigured,
  parseDataUrl,
  uploadBufferToDrive,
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

// Ambil daftar semua file/foto di folder Google Drive target
router.get("/list", async (req, res) => {
  try {
    if (!isGoogleDriveConfigured()) {
      return res.status(503).json({
        error:
          "Google Drive belum dikonfigurasi di server. Lengkapi variabel GOOGLE_* di .env.",
      });
    }

    const { folder, files } = await listFilesInDriveFolder({
      pageSize: req.query.limit || 100,
    });

    const protocol = req.headers["x-forwarded-proto"] || req.protocol || "http";
    const host = req.get("host") || `localhost:${process.env.PORT || 3000}`;

    const enriched = files.map((file) => ({
      ...file,
      url: `${protocol}://${host}/api/media/${file.id}`,
    }));

    return res.json({
      success: true,
      folder,
      count: enriched.length,
      data: enriched,
    });
  } catch (err) {
    return res.status(err.statusCode || 500).json({
      error: err.message || "Gagal mengambil daftar foto dari Google Drive.",
    });
  }
});

// Upload foto/dokumen/video (base64 dataUrl) ke Google Drive (hanya Admin)
router.post("/upload", requireAdmin, async (req, res) => {
  try {
    if (!isGoogleDriveConfigured()) {
      return res.status(503).json({
        error:
          "Google Drive belum dikonfigurasi di server. Lengkapi variabel GOOGLE_* di .env terlebih dahulu.",
      });
    }

    const { dataUrl, filename, folderPath, description, workDate } = req.body || {};
    const { mimeType, ext, buffer } = parseDataUrl(dataUrl);

    const uploaded = await uploadBufferToDrive({
      buffer,
      filename,
      mimeType,
      ext,
      folderPath,
      description,
      workDate,
    });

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
    // Override header no-store dari /api agar gambar di-cache browser/HP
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

// Hapus file di Google Drive (hanya Admin)
router.delete("/:fileId", requireAdmin, async (req, res) => {
  try {
    if (!isGoogleDriveConfigured()) {
      return res.status(503).json({
        error: "Google Drive belum dikonfigurasi di server.",
      });
    }

    const { fileId } = req.params;
    const result = await deleteFileFromDrive(fileId);
    return res.json({ success: true, data: result });
  } catch (err) {
    const status = err.code === 404 || err.status === 404 ? 404 : 500;
    return res.status(status).json({
      error: err.message || "Gagal menghapus file dari Google Drive.",
    });
  }
});

export default router;
