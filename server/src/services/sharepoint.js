const axios = require("axios");
const { getClientCredentialsToken } = require("./auth");

/**
 * Sube un archivo a una carpeta de SharePoint usando Graph:
 * PUT /sites/{siteId}/drive/items/{folderId}:/{filename}:/content
 *
 * Requiere:
 * - SHAREPOINT_SITE_ID (Graph site id)
 * - SHAREPOINT_FOLDER_ITEM_ID (Drive item id de la carpeta destino)
 */
async function uploadToSharePoint({ fileBuffer, fileName }) {
  const siteId = process.env.SHAREPOINT_SITE_ID;
  const folderItemId = process.env.SHAREPOINT_FOLDER_ITEM_ID;

  if (!siteId || !folderItemId) {
    throw new Error("Faltan SHAREPOINT_SITE_ID o SHAREPOINT_FOLDER_ITEM_ID en .env");
  }

  const token = await getClientCredentialsToken("https://graph.microsoft.com/.default");

  const url = `https://graph.microsoft.com/v1.0/sites/${siteId}/drive/items/${folderItemId}:/${encodeURIComponent(
    fileName
  )}:/content`;

  const { data } = await axios.put(url, fileBuffer, {
    headers: {
      Authorization: `Bearer ${token}`,
      "Content-Type":
        "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet"
    },
    maxBodyLength: Infinity,
    maxContentLength: Infinity
  });

  // data trae el driveItem: id, webUrl, name, etc.
  return data;
}

module.exports = { uploadToSharePoint };
