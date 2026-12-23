# Dokumentasi Kerja Alat Berat

Aplikasi web PWA (*offline-first*) untuk dokumentasi pekerjaan lapangan alat berat, menggunakan arsitektur hybrid:
- **PostgreSQL (Neon / Supabase)** — menyimpan data teks, proyek, unit alat berat, log harian, dan metadata file.
- **Google Drive API (OAuth2)** — menyimpan foto, PDF, dan video dokumentasi lapangan ke folder Drive pribadi, lalu disajikan lewat endpoint proxy `/api/media/:fileId`.

## Struktur Proyek

```text
.
├── riglog-api/   # Backend Express + PostgreSQL + Google Drive API
└── riglog-pwa/   # Frontend React + Vite + PWA (Offline-First)
```

## Setup Google Drive Storage

1. Buat 1 folder baru di Google Drive (misal `Dokum_Alat_Berat`) — biarkan aksesnya **Restricted (Pribadi)**. Salin **Folder ID** dari URL browser:
   ```text
   https://drive.google.com/drive/folders/<GOOGLE_DRIVE_FOLDER_ID>
   ```
2. Di [Google Cloud Console](https://console.cloud.google.com/):
   - Buat project baru → aktifkan **Google Drive API**.
   - Atur **OAuth consent screen** (*External*) dan tambahkan email akun Google kamu di **Test users**.
   - Buat **Credentials → OAuth client ID** (*Web application*) dengan **Authorized redirect URI**:
     ```text
     http://localhost:3001/oauth2callback
     ```
3. Salin `riglog-api/.env.example` menjadi `riglog-api/.env`, lalu isi:
   ```env
   GOOGLE_CLIENT_ID=...
   GOOGLE_CLIENT_SECRET=...
   GOOGLE_DRIVE_FOLDER_ID=...
   ```
4. Jalankan otorisasi 1x klik untuk mengisi `GOOGLE_REFRESH_TOKEN` otomatis:
   ```bash
   cd riglog-api
   npm install
   npm run gdrive:auth
   ```
5. Tes koneksi & upload gambar pertama ke Google Drive:
   ```bash
   npm run gdrive:test
   ```

## Menjalankan Aplikasi Secara Lokal

```bash
# Terminal 1 - Backend API
cd riglog-api
npm run dev

# Terminal 2 - Frontend PWA
cd riglog-pwa
npm install
npm run dev
```
