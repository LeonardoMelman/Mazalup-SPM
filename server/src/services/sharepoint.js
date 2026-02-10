const axios = require("axios");
const { getClientCredentialsToken } = require("./auth");

/**
 * Subida simple a SharePoint via Microsoft Graph:
 * PUT /drives/{driveId}/items/{folderId}:/{filename}:/content
 *
 * Requiere en .env:
 * - SHAREPOINT_DRIVE_ID
 * - SHAREPOINT_FOLDER_ITEM_ID
 * - (y tus AZURE_* para token)
 */
async function uploadToSharePoint(file, filenameOverride) {
  if (!file) throw new Error("uploadToSharePoint: missing file");
  if (!file.buffer || !Buffer.isBuffer(file.buffer)) {
    throw new Error("uploadToSharePoint: file.buffer missing (multer memoryStorage required)");
  }

  const driveId = process.env.SHAREPOINT_DRIVE_ID;
  const folderId = process.env.SHAREPOINT_FOLDER_ITEM_ID;

  if (!driveId || !folderId) {
    throw new Error("Faltan SHAREPOINT_DRIVE_ID / SHAREPOINT_FOLDER_ITEM_ID en .env");
  }

  // ✅ SIEMPRE usar originalname (multer memoryStorage) o override explícito
  const filename = filenameOverride || file.originalname || `upload-${Date.now()}`;

  // Token para Graph
  const token = await getClientCredentialsToken("https://graph.microsoft.com/.default");

  // Graph: subir contenido al folder
  const url = `https://graph.microsoft.com/v1.0/drives/${driveId}/items/${folderId}:/${encodeURIComponent(
    filename
  )}:/content`;

  const res = await axios.put(url, file.buffer, {
    headers: {
      Authorization: `Bearer ${token}`,
      "Content-Type": file.mimetype || "application/octet-stream",
    },
    maxBodyLength: Infinity,
    maxContentLength: Infinity,
  });

  const item = res.data || {};

  // 🔥 Normalizamos lo mínimo que necesitamos para el resto del sistema
  return {
    ...item, // mantiene webUrl, name, parentReference, etc.
    driveItemId: item.id || "", // ✅ esto es lo que vas a guardar en Dataverse
  };
}

module.exports = { uploadToSharePoint };
