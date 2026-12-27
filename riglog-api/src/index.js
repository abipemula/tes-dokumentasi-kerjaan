import express from "express";
import cors from "cors";
import dotenv from "dotenv";
import fs from "fs";
import path from "path";
import { fileURLToPath } from "url";
import categoryRoutes from "./routes/categoryRoutes.js";
import productRoutes from "./routes/productRoutes.js";
import supplierRoutes from "./routes/supplierRoutes.js";
import stockLogRoutes from "./routes/stockLogRoutes.js";
import authRoutes from "./routes/authRoutes.js";
import settingsRoutes from "./routes/settingsRoutes.js";
import checkoutRoutes from "./routes/checkoutRoutes.js";
import mediaRoutes from "./routes/mediaRoutes.js";
import serviceRoutes from "./routes/serviceRoutes.js";
import { requireAdmin } from "./middleware/adminAuth.js";
import { isPostgresConfigured, ensurePostgresReady } from "./config/db.js";
import { isSupabaseConfigured } from "./config/supabaseClient.js";
import { ActivityModel } from "./models/activityModel.js";
import {
  isGoogleDriveConfigured,
  parseDataUrl,
  uploadBufferToDrive,
} from "./services/driveService.js";

dotenv.config();

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);
const UPLOADS_DIR = path.resolve(__dirname, "../uploads");

if (!process.env.VERCEL) {
  try {
    fs.mkdirSync(UPLOADS_DIR, { recursive: true });
  } catch (err) {
    console.warn("[RigLog API] Skip create uploads dir:", err.message);
  }
}

const app = express();
app.use(
  cors({
    origin: "*",
    methods: ["GET", "POST", "PUT", "PATCH", "DELETE", "OPTIONS"],
    allowedHeaders: ["Content-Type", "Authorization", "x-admin-token"],
  })
);
app.options("*", cors());
app.use(express.json({ limit: "15mb" }));

// Mencegah browser/PWA cache data API yang basi (fix bug database tidak sinkron)
app.use("/api", (req, res, next) => {
  res.setHeader("Cache-Control", "no-store, no-cache, must-revalidate, proxy-revalidate");
  res.setHeader("Pragma", "no-cache");
  res.setHeader("Expires", "0");
  next();
});

// Layani file gambar komponen yang tersimpan di disk lokal (non-serverless)
if (!process.env.VERCEL) {
  app.use("/uploads", express.static(UPLOADS_DIR));
}

// Endpoint upload gambar/media (memerlukan akses Admin)
// Prioritas: Google Drive (jika dikonfigurasi) -> fallback cloud base64 / disk lokal
app.post("/api/upload", requireAdmin, async (req, res) => {
  try {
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
    if (!dataUrl || typeof dataUrl !== "string") {
      return res.status(400).json({ error: "Field dataUrl wajib diisi." });
    }

    if (isGoogleDriveConfigured()) {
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
        console.warn("[Upload] Skip DB metadata save:", e.message)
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
    }

    const match = dataUrl.match(/^data:image\/([a-zA-Z0-9+.-]+);base64,(.+)$/);
    if (!match) {
      return res.status(400).json({ error: "Format gambar base64 tidak valid." });
    }

    // Jika sedang deploy di cloud serverless (Vercel / Supabase / PostgreSQL), kembalikan dataUrl langsung
    // agar gambar tersimpan utuh di kolom database tanpa bergantung pada filesystem sementara
    if (process.env.VERCEL || isPostgresConfigured || isSupabaseConfigured) {
      return res.status(201).json({
        success: true,
        data: { url: dataUrl, filename: filename || "image", storage: "database-base64" },
      });
    }

    const ext = match[1]
      .toLowerCase()
      .replace("jpeg", "jpg")
      .replace("svg+xml", "svg");
    const safeBase = (filename || "hw")
      .replace(/\.[^/.]+$/, "")
      .replace(/[^a-zA-Z0-9_-]/g, "_")
      .slice(0, 32);
    const savedName = `${safeBase}_${Date.now()}.${ext}`;
    const buffer = Buffer.from(match[2], "base64");

    fs.writeFileSync(path.join(UPLOADS_DIR, savedName), buffer);

    const protocol = req.protocol || "http";
    const host = req.get("host") || `localhost:${process.env.PORT || 3000}`;
    const publicUrl = `${protocol}://${host}/uploads/${savedName}`;

    return res.status(201).json({
      success: true,
      data: { url: publicUrl, filename: savedName, storage: "local-disk" },
    });
  } catch (err) {
    return res
      .status(500)
      .json({ error: err.message || "Gagal menyimpan gambar." });
  }
});

const getDbMode = () => {
  if (isPostgresConfigured) return "PostgreSQL Cloud (Neon / Supabase DATABASE_URL)";
  if (isSupabaseConfigured) return "Supabase PostgreSQL (REST Client)";
  return "Local Dev JSON (data/local-db.json — sementara untuk testing lokal)";
};

const getMediaStorageMode = () => {
  if (isGoogleDriveConfigured()) return "Google Drive API (OAuth2)";
  if (process.env.VERCEL || isPostgresConfigured || isSupabaseConfigured) {
    return "Database Base64 Fallback (Google Drive belum dikonfigurasi)";
  }
  return "Local Disk (/uploads)";
};

// Endpoint status kesehatan API
app.get("/", (req, res) => {
  res.json({
    app: "RigLog API - Dokumentasi Kerja Alat Berat",
    version: "1.2.0",
    database: getDbMode(),
    mediaStorage: getMediaStorageMode(),
    endpoints: [
      "/api/auth/login",
      "/api/auth/verify",
      "/api/settings",
      "/api/categories",
      "/api/products",
      "/api/suppliers",
      "/api/stock-logs",
      "/api/checkout",
      "/api/upload",
      "/api/media/status",
      "/api/media/upload",
      "/api/media/:fileId",
    ],
  });
});

app.use("/api/auth", authRoutes);
app.use("/api/settings", settingsRoutes);
app.use("/api/categories", categoryRoutes);
app.use("/api/products", productRoutes);
app.use("/api/suppliers", supplierRoutes);
app.use("/api/customers", supplierRoutes);
app.use("/api/stock-logs", stockLogRoutes);
app.use("/api/checkout", checkoutRoutes);
app.use("/api/media", mediaRoutes);
app.use("/api/services", serviceRoutes);

if (isPostgresConfigured) {
  ensurePostgresReady()
    .then(() => console.log("[RigLog API] Skema PostgreSQL siap."))
    .catch((err) =>
      console.error("[RigLog API] Gagal inisialisasi PostgreSQL:", err.message)
    );
}

const port = process.env.PORT || 3000;
if (!process.env.VERCEL) {
  app.listen(port, () => {
    console.log(`[RigLog API] Server running on http://localhost:${port}`);
    console.log(`[RigLog API] Database Mode: ${getDbMode()}`);
  });
}

export default app;
