import dotenv from "dotenv";
import pg from "pg";

dotenv.config();

const { Pool } = pg;

const databaseUrl = process.env.DATABASE_URL;

export const isPostgresConfigured = Boolean(
  databaseUrl &&
    (databaseUrl.startsWith("postgres://") ||
      databaseUrl.startsWith("postgresql://"))
);

export const pgPool = isPostgresConfigured
  ? new Pool({
      connectionString: databaseUrl,
      ssl: databaseUrl.includes("localhost")
        ? false
        : { rejectUnauthorized: false },
    })
  : null;

let initPromise = null;

/**
 * Inisialisasi otomatis tabel PostgreSQL (Neon) untuk Dokumentasi Kerja.
 * Tidak lagi men-seed data komponen PC lama agar database baru tetap bersih.
 */
export async function ensurePostgresReady() {
  if (!isPostgresConfigured || !pgPool) return;
  if (initPromise) return initPromise;

  initPromise = (async () => {
    await pgPool.query(`
      CREATE TABLE IF NOT EXISTS app_settings (
        key text PRIMARY KEY,
        value jsonb NOT NULL,
        updated_at timestamptz DEFAULT now()
      );

      CREATE TABLE IF NOT EXISTS work_activities (
        file_id text PRIMARY KEY,
        filename text DEFAULT '',
        work_date text DEFAULT '',
        end_date text DEFAULT '',
        work_time text DEFAULT '',
        location text DEFAULT '',
        duration text DEFAULT '',
        equipment_category text DEFAULT '',
        group_id text DEFAULT '',
        description text DEFAULT '',
        status text DEFAULT 'completed',
        created_at timestamptz DEFAULT now(),
        updated_at timestamptz DEFAULT now()
      );

      ALTER TABLE work_activities ADD COLUMN IF NOT EXISTS status text DEFAULT 'completed';
      ALTER TABLE work_activities ADD COLUMN IF NOT EXISTS end_date text DEFAULT '';
      ALTER TABLE work_activities ADD COLUMN IF NOT EXISTS equipment_category text DEFAULT '';
      ALTER TABLE work_activities ADD COLUMN IF NOT EXISTS group_id text DEFAULT '';
    `);
  })().catch((err) => {
    initPromise = null;
    throw err;
  });

  return initPromise;
}
