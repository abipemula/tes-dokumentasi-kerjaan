import crypto from "crypto";
import { isPostgresConfigured, pgPool, ensurePostgresReady } from "../config/db.js";

const localFallbackList = [];

const normalizeStatus = (val) => {
  const s = String(val || "").trim().toLowerCase();
  return s === "completed" || s === "selesai" ? "completed" : "ongoing";
};

const normalizeServicePayload = (payload = {}) => ({
  serviceDate:
    typeof payload.serviceDate === "string" && payload.serviceDate.trim()
      ? payload.serviceDate.trim()
      : new Date().toISOString().slice(0, 10),
  equipmentName:
    typeof payload.equipmentName === "string" ? payload.equipmentName.trim() : "",
  servicedPart:
    typeof payload.servicedPart === "string" ? payload.servicedPart.trim() : "",
  cost: Math.max(0, Number(payload.cost || 0) || 0),
  location: typeof payload.location === "string" ? payload.location.trim() : "",
  technician:
    typeof payload.technician === "string" ? payload.technician.trim() : "",
  status: normalizeStatus(payload.status),
  photoFileId:
    typeof payload.photoFileId === "string" ? payload.photoFileId.trim() : "",
  photoUrl: typeof payload.photoUrl === "string" ? payload.photoUrl.trim() : "",
  notes: typeof payload.notes === "string" ? payload.notes.trim() : "",
});

const mapRow = (row) => ({
  id: row.id,
  serviceDate: row.service_date || "",
  equipmentName: row.equipment_name || "",
  servicedPart: row.serviced_part || "",
  cost: Number(row.cost || 0),
  location: row.location || "",
  technician: row.technician || "",
  status: normalizeStatus(row.status),
  photoFileId: row.photo_file_id || "",
  photoUrl: row.photo_url || "",
  notes: row.notes || "",
  createdAt: row.created_at,
  updatedAt: row.updated_at,
});

export const ServiceModel = {
  async getAll() {
    if (isPostgresConfigured) {
      await ensurePostgresReady();
      const { rows } = await pgPool.query(
        `SELECT id, service_date, equipment_name, serviced_part, cost, location,
                technician, status, photo_file_id, photo_url, notes, created_at, updated_at
         FROM equipment_services
         ORDER BY service_date DESC, created_at DESC`
      );
      return rows.map(mapRow);
    }

    return [...localFallbackList].sort(
      (a, b) =>
        (b.serviceDate || "").localeCompare(a.serviceDate || "") ||
        new Date(b.createdAt || 0) - new Date(a.createdAt || 0)
    );
  },

  async create(payload = {}) {
    const clean = normalizeServicePayload(payload);
    if (!clean.equipmentName) {
      const err = new Error("Nama / jenis alat wajib diisi.");
      err.statusCode = 400;
      throw err;
    }
    if (!clean.servicedPart) {
      const err = new Error("Deskripsi bagian yang diservis wajib diisi.");
      err.statusCode = 400;
      throw err;
    }

    if (isPostgresConfigured) {
      await ensurePostgresReady();
      const { rows } = await pgPool.query(
        `INSERT INTO equipment_services (
           service_date, equipment_name, serviced_part, cost, location,
           technician, status, photo_file_id, photo_url, notes
         ) VALUES ($1,$2,$3,$4,$5,$6,$7,$8,$9,$10)
         RETURNING id, service_date, equipment_name, serviced_part, cost, location,
                   technician, status, photo_file_id, photo_url, notes, created_at, updated_at`,
        [
          clean.serviceDate,
          clean.equipmentName,
          clean.servicedPart,
          clean.cost,
          clean.location,
          clean.technician,
          clean.status,
          clean.photoFileId,
          clean.photoUrl,
          clean.notes,
        ]
      );
      return mapRow(rows[0]);
    }

    const now = new Date().toISOString();
    const record = {
      id: crypto.randomUUID(),
      ...clean,
      createdAt: now,
      updatedAt: now,
    };
    localFallbackList.unshift(record);
    return record;
  },

  async update(id, payload = {}) {
    const clean = normalizeServicePayload(payload);
    if (!clean.equipmentName) {
      const err = new Error("Nama / jenis alat wajib diisi.");
      err.statusCode = 400;
      throw err;
    }
    if (!clean.servicedPart) {
      const err = new Error("Deskripsi bagian yang diservis wajib diisi.");
      err.statusCode = 400;
      throw err;
    }

    if (isPostgresConfigured) {
      await ensurePostgresReady();
      const { rows } = await pgPool.query(
        `UPDATE equipment_services
         SET service_date = $2,
             equipment_name = $3,
             serviced_part = $4,
             cost = $5,
             location = $6,
             technician = $7,
             status = $8,
             photo_file_id = COALESCE(NULLIF($9, ''), photo_file_id),
             photo_url = COALESCE(NULLIF($10, ''), photo_url),
             notes = $11,
             updated_at = now()
         WHERE id = $1
         RETURNING id, service_date, equipment_name, serviced_part, cost, location,
                   technician, status, photo_file_id, photo_url, notes, created_at, updated_at`,
        [
          id,
          clean.serviceDate,
          clean.equipmentName,
          clean.servicedPart,
          clean.cost,
          clean.location,
          clean.technician,
          clean.status,
          clean.photoFileId,
          clean.photoUrl,
          clean.notes,
        ]
      );
      if (!rows.length) {
        const err = new Error("Catatan servis tidak ditemukan.");
        err.statusCode = 404;
        throw err;
      }
      return mapRow(rows[0]);
    }

    const idx = localFallbackList.findIndex((s) => s.id === id);
    if (idx === -1) {
      const err = new Error("Catatan servis tidak ditemukan.");
      err.statusCode = 404;
      throw err;
    }
    localFallbackList[idx] = {
      ...localFallbackList[idx],
      ...clean,
      updatedAt: new Date().toISOString(),
    };
    return localFallbackList[idx];
  },

  async remove(id) {
    if (isPostgresConfigured) {
      await ensurePostgresReady();
      const { rows } = await pgPool.query(
        "DELETE FROM equipment_services WHERE id = $1 RETURNING id, photo_file_id",
        [id]
      );
      if (!rows.length) {
        const err = new Error("Catatan servis tidak ditemukan.");
        err.statusCode = 404;
        throw err;
      }
      return { deleted: true, id: rows[0].id, photoFileId: rows[0].photo_file_id || "" };
    }

    const idx = localFallbackList.findIndex((s) => s.id === id);
    if (idx === -1) {
      const err = new Error("Catatan servis tidak ditemukan.");
      err.statusCode = 404;
      throw err;
    }
    const [removed] = localFallbackList.splice(idx, 1);
    return { deleted: true, id: removed.id, photoFileId: removed.photoFileId || "" };
  },
};
