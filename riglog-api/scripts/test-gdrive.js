import path from "path";
import { fileURLToPath } from "url";
import dotenv from "dotenv";

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);
dotenv.config({ path: path.resolve(__dirname, "../.env") });

import {
  getDriveConfigStatus,
  verifyDriveConnection,
  uploadBufferToDrive,
} from "../src/services/driveService.js";

// PNG 1x1 pixel biru kecil untuk uji coba upload
const SAMPLE_PNG_BASE64 =
  "iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mNk+M9QDwADhgGAWjR9awAAAABJRU5ErkJggg==";

const main = async () => {
  console.log("\n=== Tes Koneksi & Upload Google Drive ===");

  const status = getDriveConfigStatus();
  if (!status.configured) {
    console.error(`[ERROR] Variabel .env belum lengkap: ${status.missing.join(", ")}`);
    process.exit(1);
  }

  console.log("1. Mengecek akses akun & folder target...");
  const info = await verifyDriveConnection();
  const limitTB = info.storageQuota?.limit
    ? (Number(info.storageQuota.limit) / 1024 ** 4).toFixed(2) + " TB"
    : "Unlimited / N/A";
  const usageGB = info.storageQuota?.usage
    ? (Number(info.storageQuota.usage) / 1024 ** 3).toFixed(2) + " GB"
    : "0 GB";

  console.log(`   Akun   : ${info.account?.displayName} (${info.account?.emailAddress})`);
  console.log(`   Kuota  : ${usageGB} terpakai dari ${limitTB}`);
  console.log(`   Folder : ${info.folder?.name} (ID: ${info.folder?.id})`);

  console.log("\n2. Mencoba upload gambar tes ke folder Google Drive...");
  const buffer = Buffer.from(SAMPLE_PNG_BASE64, "base64");
  const uploaded = await uploadBufferToDrive({
    buffer,
    filename: "tes_koneksi_dokum",
    mimeType: "image/png",
    ext: "png",
  });

  console.log("   [OK] Upload berhasil!");
  console.log(`   File ID   : ${uploaded.fileId}`);
  console.log(`   Nama File : ${uploaded.filename}`);
  console.log(`   Link Drive: ${uploaded.webViewLink}`);
  console.log(`   Proxy URL : http://localhost:${process.env.PORT || 3000}/api/media/${uploaded.fileId}\n`);
};

main().catch((err) => {
  console.error("\n[ERROR] Tes Google Drive gagal:", err.message);
  if (err.response?.data) {
    console.error("Detail:", JSON.stringify(err.response.data, null, 2));
  }
  process.exit(1);
});
