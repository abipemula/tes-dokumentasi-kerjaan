import { google } from "googleapis";
import { Readable } from "stream";

let cachedDriveClient = null;

const REQUIRED_ENV_VARS = [
  "GOOGLE_CLIENT_ID",
  "GOOGLE_CLIENT_SECRET",
  "GOOGLE_REFRESH_TOKEN",
  "GOOGLE_DRIVE_FOLDER_ID",
];

export const getDriveConfigStatus = () => {
  const missing = REQUIRED_ENV_VARS.filter(
    (key) => !process.env[key] || !String(process.env[key]).trim()
  );
  return {
    configured: missing.length === 0,
    missing,
  };
};

export const isGoogleDriveConfigured = () => getDriveConfigStatus().configured;

const getDriveClient = () => {
  if (cachedDriveClient) return cachedDriveClient;

  const { configured, missing } = getDriveConfigStatus();
  if (!configured) {
    throw new Error(
      `Google Drive belum dikonfigurasi. Env yang masih kosong: ${missing.join(", ")}`
    );
  }

  const oauth2Client = new google.auth.OAuth2(
    process.env.GOOGLE_CLIENT_ID.trim(),
    process.env.GOOGLE_CLIENT_SECRET.trim(),
    process.env.GOOGLE_REDIRECT_URI?.trim() || "http://localhost:3001/oauth2callback"
  );

  oauth2Client.setCredentials({
    refresh_token: process.env.GOOGLE_REFRESH_TOKEN.trim(),
  });

  cachedDriveClient = google.drive({ version: "v3", auth: oauth2Client });
  return cachedDriveClient;
};

const MIME_TO_EXT = {
  "image/jpeg": "jpg",
  "image/jpg": "jpg",
  "image/png": "png",
  "image/webp": "webp",
  "image/gif": "gif",
  "image/svg+xml": "svg",
  "application/pdf": "pdf",
  "video/mp4": "mp4",
  "video/webm": "webm",
  "video/quicktime": "mov",
};

export const parseDataUrl = (dataUrl) => {
  if (!dataUrl || typeof dataUrl !== "string") {
    throw new Error("Field dataUrl wajib diisi.");
  }

  const match = dataUrl.match(/^data:([a-zA-Z0-9/+.-]+);base64,(.+)$/);
  if (!match) {
    throw new Error("Format dataUrl base64 tidak valid.");
  }

  const mimeType = match[1].toLowerCase();
  const base64Data = match[2];
  const ext = MIME_TO_EXT[mimeType] || mimeType.split("/")[1]?.split("+")[0] || "bin";
  const buffer = Buffer.from(base64Data, "base64");

  if (!buffer.length) {
    throw new Error("Data file kosong.");
  }

  return { mimeType, ext, buffer };
};

const sanitizeName = (name, fallback = "media") => {
  const cleaned = String(name || fallback)
    .replace(/\.[^/.]+$/, "")
    .replace(/[^a-zA-Z0-9._ -]/g, "_")
    .trim()
    .slice(0, 64);
  return cleaned || fallback;
};

/**
 * Cari atau buat subfolder di dalam folder induk Google Drive.
 * Mendukung path bersarang seperti "2026/Proyek_A".
 */
export const ensureSubfolderPath = async (folderPath) => {
  const drive = getDriveClient();
  let parentId = process.env.GOOGLE_DRIVE_FOLDER_ID.trim();

  if (!folderPath || !String(folderPath).trim()) {
    return parentId;
  }

  const segments = String(folderPath)
    .split(/[\\/]+/)
    .map((s) => s.trim().replace(/['"]/g, ""))
    .filter(Boolean);

  for (const segment of segments) {
    const query = [
      `name = '${segment.replace(/\\/g, "\\\\").replace(/'/g, "\\'")}'`,
      `'${parentId}' in parents`,
      "mimeType = 'application/vnd.google-apps.folder'",
      "trashed = false",
    ].join(" and ");

    const listRes = await drive.files.list({
      q: query,
      fields: "files(id, name)",
      spaces: "drive",
      pageSize: 1,
    });

    if (listRes.data.files && listRes.data.files.length > 0) {
      parentId = listRes.data.files[0].id;
    } else {
      const createRes = await drive.files.create({
        requestBody: {
          name: segment,
          mimeType: "application/vnd.google-apps.folder",
          parents: [parentId],
        },
        fields: "id, name",
      });
      parentId = createRes.data.id;
    }
  }

  return parentId;
};

const clipAppProp = (val, maxBytes = 90) => {
  const str = String(val || "").trim();
  if (!str) return "";
  let out = str;
  while (Buffer.byteLength(out, "utf8") > maxBytes) {
    out = out.slice(0, -1);
  }
  return out;
};

const normalizeActivityStatus = (val) => {
  const s = String(val || "").trim().toLowerCase();
  return s === "ongoing" || s === "berlangsung" || s === "in_progress"
    ? "ongoing"
    : "completed";
};

export const uploadBufferToDrive = async ({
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
}) => {
  const drive = getDriveClient();
  const targetFolderId = await ensureSubfolderPath(folderPath);

  const safeBase = sanitizeName(filename, "dokum");
  const resolvedExt = ext || MIME_TO_EXT[mimeType] || "bin";
  const finalName = `${safeBase}_${Date.now()}.${resolvedExt}`;

  const cleanDesc = typeof description === "string" ? description.trim() : "";
  const cleanWorkDate =
    typeof workDate === "string" && /^\d{4}-\d{2}-\d{2}$/.test(workDate.trim())
      ? workDate.trim()
      : new Date().toISOString().slice(0, 10);
  const cleanEndDate =
    typeof endDate === "string" && /^\d{4}-\d{2}-\d{2}$/.test(endDate.trim())
      ? endDate.trim()
      : "";
  const cleanWorkTime =
    typeof workTime === "string" ? workTime.trim().slice(0, 16) : "";
  const cleanLocation =
    typeof location === "string" ? location.trim() : "";
  const cleanDuration =
    typeof duration === "string" ? duration.trim() : "";
  const cleanEquipment =
    typeof equipmentCategory === "string" ? equipmentCategory.trim() : "";
  const cleanGroupId =
    typeof groupId === "string" ? groupId.trim().slice(0, 64) : "";
  const cleanStatus = normalizeActivityStatus(status);

  const requestBody = {
    name: finalName,
    parents: [targetFolderId],
    ...(cleanDesc ? { description: cleanDesc } : {}),
    appProperties: {
      workDate: clipAppProp(cleanWorkDate),
      endDate: clipAppProp(cleanEndDate),
      workTime: clipAppProp(cleanWorkTime),
      location: clipAppProp(cleanLocation),
      duration: clipAppProp(cleanDuration),
      equipmentCategory: clipAppProp(cleanEquipment),
      groupId: clipAppProp(cleanGroupId),
      status: cleanStatus,
    },
  };

  const response = await drive.files.create({
    requestBody,
    media: {
      mimeType,
      body: Readable.from(buffer),
    },
    fields:
      "id, name, mimeType, size, description, appProperties, webViewLink, createdTime",
  });

  const file = response.data;
  return {
    fileId: file.id,
    filename: file.name,
    mimeType: file.mimeType || mimeType,
    size: file.size ? Number(file.size) : buffer.length,
    description: file.description || cleanDesc,
    workDate: file.appProperties?.workDate || cleanWorkDate,
    endDate: cleanEndDate || file.appProperties?.endDate || "",
    workTime: file.appProperties?.workTime || cleanWorkTime,
    location: cleanLocation || file.appProperties?.location || "",
    duration: cleanDuration || file.appProperties?.duration || "",
    equipmentCategory:
      cleanEquipment || file.appProperties?.equipmentCategory || "",
    groupId: cleanGroupId || file.appProperties?.groupId || "",
    status: normalizeActivityStatus(file.appProperties?.status || cleanStatus),
    webViewLink: file.webViewLink || `https://drive.google.com/file/d/${file.id}/view`,
    createdTime: file.createdTime,
  };
};

export const updateFileMetadataInDrive = async (
  fileId,
  {
    description,
    workDate,
    endDate,
    workTime,
    location,
    duration,
    equipmentCategory,
    groupId,
    status,
  } = {}
) => {
  const drive = getDriveClient();

  const cleanDesc = typeof description === "string" ? description.trim() : "";
  const cleanWorkDate =
    typeof workDate === "string" ? workDate.trim() : "";
  const cleanEndDate =
    typeof endDate === "string" ? endDate.trim() : "";
  const cleanWorkTime =
    typeof workTime === "string" ? workTime.trim().slice(0, 16) : "";
  const cleanLocation =
    typeof location === "string" ? location.trim() : "";
  const cleanDuration =
    typeof duration === "string" ? duration.trim() : "";
  const cleanEquipment =
    typeof equipmentCategory === "string" ? equipmentCategory.trim() : "";
  const cleanStatus = normalizeActivityStatus(status);

  const appProperties = {
    workDate: clipAppProp(cleanWorkDate),
    endDate: clipAppProp(cleanEndDate),
    workTime: clipAppProp(cleanWorkTime),
    location: clipAppProp(cleanLocation),
    duration: clipAppProp(cleanDuration),
    equipmentCategory: clipAppProp(cleanEquipment),
    status: cleanStatus,
  };
  if (typeof groupId === "string" && groupId.trim()) {
    appProperties.groupId = clipAppProp(groupId.trim());
  }

  const response = await drive.files.update({
    fileId,
    requestBody: {
      description: cleanDesc,
      appProperties,
    },
    fields:
      "id, name, mimeType, size, description, appProperties, webViewLink, createdTime, modifiedTime",
  });

  const file = response.data;
  return {
    id: file.id,
    name: file.name,
    mimeType: file.mimeType || "application/octet-stream",
    size: file.size ? Number(file.size) : 0,
    description: file.description || cleanDesc,
    workDate: cleanWorkDate || file.appProperties?.workDate || "",
    endDate: cleanEndDate || file.appProperties?.endDate || "",
    workTime: cleanWorkTime || file.appProperties?.workTime || "",
    location: cleanLocation || file.appProperties?.location || "",
    duration: cleanDuration || file.appProperties?.duration || "",
    equipmentCategory:
      cleanEquipment || file.appProperties?.equipmentCategory || "",
    groupId: file.appProperties?.groupId || groupId || "",
    status: normalizeActivityStatus(cleanStatus || file.appProperties?.status),
    createdTime: file.createdTime,
    modifiedTime: file.modifiedTime,
    webViewLink: file.webViewLink || `https://drive.google.com/file/d/${file.id}/view`,
  };
};

export const getFileFromDrive = async (fileId) => {
  const drive = getDriveClient();

  const metaRes = await drive.files.get({
    fileId,
    fields: "id, name, mimeType, size, trashed",
  });

  if (metaRes.data.trashed) {
    const err = new Error("File sudah dihapus di Google Drive.");
    err.statusCode = 404;
    throw err;
  }

  const mediaRes = await drive.files.get(
    { fileId, alt: "media" },
    { responseType: "stream" }
  );

  return {
    metadata: metaRes.data,
    stream: mediaRes.data,
  };
};

export const deleteFileFromDrive = async (fileId) => {
  const drive = getDriveClient();
  await drive.files.delete({ fileId });
  return { deleted: true, fileId };
};

export const listFilesInDriveFolder = async ({ pageSize = 100 } = {}) => {
  const drive = getDriveClient();
  const folderId = process.env.GOOGLE_DRIVE_FOLDER_ID.trim();

  const [folderRes, listRes] = await Promise.all([
    drive.files.get({
      fileId: folderId,
      fields: "id, name",
    }),
    drive.files.list({
      q: `'${folderId}' in parents and trashed = false and mimeType != 'application/vnd.google-apps.folder'`,
      fields:
        "files(id, name, mimeType, size, description, appProperties, createdTime, modifiedTime, webViewLink, imageMediaMetadata(width, height))",
      orderBy: "createdTime desc",
      pageSize: Math.min(Math.max(Number(pageSize) || 100, 1), 200),
      spaces: "drive",
    }),
  ]);

  const files = (listRes.data.files || [])
    .map((f) => ({
      id: f.id,
      name: f.name,
      mimeType: f.mimeType || "application/octet-stream",
      size: f.size ? Number(f.size) : 0,
      description: f.description || "",
      workDate: f.appProperties?.workDate || (f.createdTime ? f.createdTime.slice(0, 10) : ""),
      endDate: f.appProperties?.endDate || "",
      workTime: f.appProperties?.workTime || "",
      location: f.appProperties?.location || "",
      duration: f.appProperties?.duration || "",
      equipmentCategory: f.appProperties?.equipmentCategory || "",
      groupId: f.appProperties?.groupId || "",
      status: normalizeActivityStatus(f.appProperties?.status),
      createdTime: f.createdTime,
      modifiedTime: f.modifiedTime,
      webViewLink: f.webViewLink || `https://drive.google.com/file/d/${f.id}/view`,
      width: f.imageMediaMetadata?.width || null,
      height: f.imageMediaMetadata?.height || null,
    }))
    .sort((a, b) => new Date(b.createdTime || 0) - new Date(a.createdTime || 0));

  return {
    folder: folderRes.data,
    files,
  };
};

export const verifyDriveConnection = async () => {
  const drive = getDriveClient();
  const folderId = process.env.GOOGLE_DRIVE_FOLDER_ID.trim();

  const folderRes = await drive.files.get({
    fileId: folderId,
    fields: "id, name, mimeType, trashed",
  });

  const aboutRes = await drive.about.get({
    fields: "user(emailAddress, displayName), storageQuota(limit, usage)",
  });

  return {
    folder: folderRes.data,
    account: aboutRes.data.user,
    storageQuota: aboutRes.data.storageQuota,
  };
};
