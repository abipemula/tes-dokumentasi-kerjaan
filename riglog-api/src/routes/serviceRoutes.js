import express from "express";
import { requireAdmin } from "../middleware/adminAuth.js";
import { ServiceModel } from "../models/serviceModel.js";
import {
  isGoogleDriveConfigured,
  deleteFileFromDrive,
} from "../services/driveService.js";

const router = express.Router();

// Seluruh endpoint pencatatan servis alat HANYA dapat diakses oleh Mode Admin
router.use(requireAdmin);

router.get("/", async (req, res) => {
  try {
    const data = await ServiceModel.getAll();
    return res.json({ success: true, count: data.length, data });
  } catch (err) {
    return res
      .status(err.statusCode || 500)
      .json({ error: err.message || "Gagal memuat catatan servis alat." });
  }
});

router.post("/", async (req, res) => {
  try {
    const created = await ServiceModel.create(req.body || {});
    return res.status(201).json({ success: true, data: created });
  } catch (err) {
    return res
      .status(err.statusCode || 500)
      .json({ error: err.message || "Gagal menyimpan catatan servis alat." });
  }
});

router.patch("/:id", async (req, res) => {
  try {
    const updated = await ServiceModel.update(req.params.id, req.body || {});
    return res.json({ success: true, data: updated });
  } catch (err) {
    return res
      .status(err.statusCode || 500)
      .json({ error: err.message || "Gagal memperbarui catatan servis alat." });
  }
});

router.delete("/:id", async (req, res) => {
  try {
    const removed = await ServiceModel.remove(req.params.id);
    if (removed.photoFileId && isGoogleDriveConfigured()) {
      await deleteFileFromDrive(removed.photoFileId).catch(() => {});
    }
    return res.json({ success: true, data: removed });
  } catch (err) {
    return res
      .status(err.statusCode || 500)
      .json({ error: err.message || "Gagal menghapus catatan servis alat." });
  }
});

export default router;
