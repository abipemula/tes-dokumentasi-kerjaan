import http from "http";
import fs from "fs";
import path from "path";
import { fileURLToPath } from "url";
import { exec } from "child_process";
import dotenv from "dotenv";
import { google } from "googleapis";

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);
const envPath = path.resolve(__dirname, "../.env");

dotenv.config({ path: envPath });

const CLIENT_ID = process.env.GOOGLE_CLIENT_ID?.trim();
const CLIENT_SECRET = process.env.GOOGLE_CLIENT_SECRET?.trim();
const PORT = 3001;
const REDIRECT_URI = `http://localhost:${PORT}/oauth2callback`;

if (!CLIENT_ID || !CLIENT_SECRET) {
  console.error("\n[ERROR] GOOGLE_CLIENT_ID dan GOOGLE_CLIENT_SECRET belum diisi di file:");
  console.error(`        ${envPath}\n`);
  console.error("Langkah cepat:");
  console.error("1. Buka riglog-api/.env");
  console.error("2. Isi GOOGLE_CLIENT_ID dan GOOGLE_CLIENT_SECRET dari Google Cloud Console");
  console.error("3. Jalankan lagi: npm run gdrive:auth\n");
  process.exit(1);
}

const oauth2Client = new google.auth.OAuth2(CLIENT_ID, CLIENT_SECRET, REDIRECT_URI);

const authUrl = oauth2Client.generateAuthUrl({
  access_type: "offline",
  prompt: "consent",
  scope: ["https://www.googleapis.com/auth/drive"],
});

const upsertEnvVar = (filePath, key, value) => {
  let content = fs.existsSync(filePath) ? fs.readFileSync(filePath, "utf8") : "";
  const regex = new RegExp(`^${key}=.*$`, "m");
  if (regex.test(content)) {
    content = content.replace(regex, `${key}=${value}`);
  } else {
    const suffix = content.endsWith("\n") || content === "" ? "" : "\n";
    content += `${suffix}${key}=${value}\n`;
  }
  fs.writeFileSync(filePath, content, "utf8");
};

const openBrowser = (url) => {
  const cmd =
    process.platform === "win32"
      ? `start "" "${url}"`
      : process.platform === "darwin"
        ? `open "${url}"`
        : `xdg-open "${url}"`;
  exec(cmd, () => {});
};

const server = http.createServer(async (req, res) => {
  const reqUrl = new URL(req.url, `http://localhost:${PORT}`);
  if (reqUrl.pathname !== "/oauth2callback") {
    res.writeHead(404, { "Content-Type": "text/plain; charset=utf-8" });
    res.end("Not found");
    return;
  }

  const error = reqUrl.searchParams.get("error");
  if (error) {
    res.writeHead(400, { "Content-Type": "text/html; charset=utf-8" });
    res.end(`<h2>Otorisasi dibatalkan/gagal: ${error}</h2>`);
    console.error(`[ERROR] Google OAuth error: ${error}`);
    server.close(() => process.exit(1));
    return;
  }

  const code = reqUrl.searchParams.get("code");
  if (!code) {
    res.writeHead(400, { "Content-Type": "text/plain; charset=utf-8" });
    res.end("Parameter code tidak ditemukan.");
    return;
  }

  try {
    const { tokens } = await oauth2Client.getToken(code);
    const refreshToken = tokens.refresh_token;

    if (!refreshToken) {
      res.writeHead(200, { "Content-Type": "text/html; charset=utf-8" });
      res.end(
        "<h2>Login berhasil, tapi Refresh Token tidak dikembalikan.</h2><p>Coba revoke akses app di myaccount.google.com/permissions lalu jalankan ulang script ini.</p>"
      );
      console.error("\n[WARN] Refresh token tidak diterima dari Google.");
      console.error("       Revoke akses app di https://myaccount.google.com/permissions lalu ulangi.\n");
      server.close(() => process.exit(1));
      return;
    }

    upsertEnvVar(envPath, "GOOGLE_REFRESH_TOKEN", refreshToken);

    res.writeHead(200, { "Content-Type": "text/html; charset=utf-8" });
    res.end(`
      <div style="font-family: system-ui, sans-serif; max-width: 520px; margin: 48px auto; padding: 24px; border: 1px solid #d1fae5; background: #ecfdf5; border-radius: 12px;">
        <h2 style="color: #065f46; margin-top: 0;">Berhasil terhubung ke Google Drive!</h2>
        <p style="color: #047857;"><code>GOOGLE_REFRESH_TOKEN</code> sudah otomatis disimpan ke file <code>riglog-api/.env</code>.</p>
        <p style="color: #374151;">Kamu boleh menutup tab browser ini dan kembali ke terminal untuk menjalankan <code>npm run gdrive:test</code>.</p>
      </div>
    `);

    console.log("\n[OK] GOOGLE_REFRESH_TOKEN berhasil didapatkan dan otomatis disimpan ke riglog-api/.env!");
    console.log("     Langkah berikutnya: jalankan `npm run gdrive:test` untuk tes upload file ke folder Drive kamu.\n");

    server.close(() => process.exit(0));
  } catch (err) {
    res.writeHead(500, { "Content-Type": "text/html; charset=utf-8" });
    res.end(`<h2>Gagal menukar token: ${err.message}</h2>`);
    console.error("\n[ERROR] Gagal menukar authorization code:", err.message);
    server.close(() => process.exit(1));
  }
});

server.listen(PORT, () => {
  console.log("\n=== Setup OAuth2 Google Drive ===");
  console.log(`Server callback aktif di: ${REDIRECT_URI}`);
  console.log("\nMembuka browser untuk login akun Google 5 TB kamu...");
  console.log("Jika browser tidak terbuka otomatis, salin & buka link ini:\n");
  console.log(authUrl);
  console.log("\nMenunggu login selesai...\n");
  openBrowser(authUrl);
});
