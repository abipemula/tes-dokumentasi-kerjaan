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

      CREATE TABLE IF NOT EXISTS equipment_services (
        id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
        service_date text NOT NULL,
        equipment_name text NOT NULL,
        serviced_part text NOT NULL,
        cost numeric(14,2) DEFAULT 0,
        location text DEFAULT '',
        technician text DEFAULT '',
        status text DEFAULT 'ongoing',
        photo_file_id text DEFAULT '',
        photo_url text DEFAULT '',
        notes text DEFAULT '',
        created_at timestamptz DEFAULT now(),
        updated_at timestamptz DEFAULT now()
      );
    `);
  })().catch((err) => {
    initPromise = null;
    throw err;
  });

  return initPromise;
}
