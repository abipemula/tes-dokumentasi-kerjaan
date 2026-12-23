# Backend API - Dokumentasi Kerja Alat Berat

REST API berbasis Express.js dengan penyimpanan metadata PostgreSQL (Neon/Supabase) dan penyimpanan media foto/PDF/video menggunakan Google Drive API.

## Script Utama

- `npm run dev` — jalankan server development (nodemon)
- `npm start` — jalankan server produksi
- `npm run gdrive:auth` — login OAuth2 Google sekali untuk menyimpan `GOOGLE_REFRESH_TOKEN` ke `.env`
- `npm run gdrive:test` — verifikasi koneksi Google Drive & tes upload gambar ke folder target

## Endpoint Media Google Drive

- `GET /api/media/status` (`?verify=1` untuk cek koneksi langsung)
- `POST /api/media/upload` (Admin) — upload base64 `dataUrl` ke Google Drive
- `POST /api/upload` (Admin) — otomatis upload ke Google Drive jika env sudah terisi
- `GET /api/media/:fileId` — proxy stream media dari Google Drive dengan browser cache
- `DELETE /api/media/:fileId` (Admin) — hapus file dari Google Drive
