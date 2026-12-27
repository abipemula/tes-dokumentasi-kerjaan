import { isPostgresConfigured, pgPool, ensurePostgresReady } from "../config/db.js";

const localFallbackMap = new Map();

const normalizeStatus = (val) => {
  const s = String(val || "").trim().toLowerCase();
  if (s === "ongoing" || s === "berlangsung" || s === "in_progress") {
    return "ongoing";
  }
  return "completed";
};

const normalizePayload = (payload = {}) => ({
  filename: typeof payload.filename === "string" ? payload.filename.trim() : "",
  workDate: typeof payload.workDate === "string" ? payload.workDate.trim() : "",
  workTime: typeof payload.workTime === "string" ? payload.workTime.trim() : "",
  location: typeof payload.location === "string" ? payload.location.trim() : "",
  duration: typeof payload.duration === "string" ? payload.duration.trim() : "",
  description:
    typeof payload.description === "string" ? payload.description.trim() : "",
  status: normalizeStatus(payload.status),
});

export const ActivityModel = {
  async getAllMap() {
    if (isPostgresConfigured) {
      await ensurePostgresReady();
      const { rows } = await pgPool.query(
        `SELECT file_id, filename, work_date, work_time, location, duration, description, status, created_at, updated_at
         FROM work_activities`
      );
      const map = new Map();
      for (const row of rows) {
        map.set(row.file_id, {
          fileId: row.file_id,
          filename: row.filename || "",
          workDate: row.work_date || "",
          workTime: row.work_time || "",
          location: row.location || "",
          duration: row.duration || "",
          description: row.description || "",
          status: normalizeStatus(row.status),
          updatedAt: row.updated_at,
        });
      }
      return map;
    }

    return new Map(localFallbackMap);
  },

  async upsert(fileId, payload = {}) {
    if (!fileId) return null;
    const clean = normalizePayload(payload);

    if (isPostgresConfigured) {
      await ensurePostgresReady();
      const { rows } = await pgPool.query(
        `INSERT INTO work_activities (
           file_id, filename, work_date, work_time, location, duration, description, status, updated_at
         ) VALUES ($1, $2, $3, $4, $5, $6, $7, $8, now())
         ON CONFLICT (file_id) DO UPDATE SET
           filename = COALESCE(NULLIF(EXCLUDED.filename, ''), work_activities.filename),
           work_date = EXCLUDED.work_date,
           work_time = EXCLUDED.work_time,
           location = EXCLUDED.location,
           duration = EXCLUDED.duration,
           description = EXCLUDED.description,
           status = EXCLUDED.status,
           updated_at = now()
         RETURNING file_id, filename, work_date, work_time, location, duration, description, status, updated_at`,
        [
          fileId,
          clean.filename,
          clean.workDate,
          clean.workTime,
          clean.location,
          clean.duration,
          clean.description,
          clean.status,
        ]
      );
      const row = rows[0];
      return {
        fileId: row.file_id,
        filename: row.filename || "",
        workDate: row.work_date || "",
        workTime: row.work_time || "",
        location: row.location || "",
        duration: row.duration || "",
        description: row.description || "",
        status: normalizeStatus(row.status),
        updatedAt: row.updated_at,
      };
    }

    const record = { fileId, ...clean, updatedAt: new Date().toISOString() };
    localFallbackMap.set(fileId, record);
    return record;
  },

  async remove(fileId) {
    if (!fileId) return;
    if (isPostgresConfigured) {
      await ensurePostgresReady();
      await pgPool.query("DELETE FROM work_activities WHERE file_id = $1", [
        fileId,
      ]);
      return;
    }
    localFallbackMap.delete(fileId);
  },
};
