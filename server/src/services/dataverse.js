const axios = require("axios");
const { getClientCredentialsToken } = require("./auth");

function dvBase() {
  return (process.env.DATAVERSE_BASE_URL || "").replace(/\/$/, "");
}

function dvUrl(path) {
  return `${dvBase()}/api/data/v9.2/${path}`;
}

async function dvRequest(method, url, data) {
  const token = await getClientCredentialsToken(`${dvBase()}/.default`);

  try {
    const res = await axios({
      method,
      url,
      data,
      headers: {
        Authorization: `Bearer ${token}`,
        Accept: "application/json",
        ...(data ? { "Content-Type": "application/json" } : {}),
        "OData-MaxVersion": "4.0",
        "OData-Version": "4.0",
        Prefer: 'return=representation,odata.include-annotations="OData.Community.Display.V1.FormattedValue"',
      },
    });
    return res.data;
  } catch (err) {
    const status = err?.response?.status;
    const resp = err?.response?.data;

    console.error("DV ERROR URL:", url);
    console.error("DV ERROR STATUS:", status);
    if (resp) console.error("DV ERROR DATA:", JSON.stringify(resp, null, 2));
    if (data) console.error("DV ERROR PAYLOAD:", JSON.stringify(data, null, 2));

    throw err;
  }
}

async function dvGet(entitySet, query = "") {
  const url = dvUrl(`${entitySet}${query ? `?${query}` : ""}`);
  return dvRequest("get", url);
}

async function dvCreate(entitySet, payload) {
  const url = dvUrl(entitySet);
  return dvRequest("post", url, payload);
}

// ---------------- USERS ----------------

async function getSpmUserIdByEmail(email) {
  const usersSet = process.env.DV_USERS_ENTITYSET || "cra0a_spm_userses";
  const safeEmail = String(email).replace(/'/g, "''");

  const data = await dvGet(
    usersSet,
    `$select=cra0a_spm_usersid,cra0a_email&$filter=cra0a_email eq '${safeEmail}'&$top=1`
  );

  const user = data?.value?.[0];
  const id = user?.cra0a_spm_usersid;

  if (!id) throw new Error(`No se encontró SPM_User con email: ${email}`);
  return id;
}

function isLength100Error(err, logicalName) {
  const msg = err?.response?.data?.error?.message || "";
  return (
    msg.includes(`length of the '${logicalName}'`) &&
    msg.includes("maximum allowed length of '100'")
  );
}

// ---------------- BATCHES ----------------

/**
 * filename: string
 * sharePointFileUrl: string  -> (LARGO) va a cra0a_sharepointfileurl (multilínea)
 * sharePointUrl: string      -> (CORTO) va a cra0a_sharepointurl (100 chars)
 * driveItemId: string        -> va a cra0a_driveitemid (texto)
 * submittedByEmail: string   -> lookup a cra0a_spm_users (hardcode default robot@mazalup.com)
 */
async function createBatch({
  filename,
  sharePointFileUrl,
  sharePointUrl,
  driveItemId,
  submittedByEmail,
}) {
  const batchesSet = process.env.DV_BATCHES_ENTITYSET || "cra0a_spm_batcheses";
  const usersEntitySet = process.env.DV_USERS_ENTITYSET || "cra0a_spm_userses";

  // ✅ default hardcode
  const email = submittedByEmail || "robot@mazalup.com";
  const userId = await getSpmUserIdByEmail(email);

  // Payload base
  const payload = {
    cra0a_filename: filename,
    cra0a_status: 562060000, // Draft

    // ✅ URL LARGA siempre acá (multiline/large text)
    ...(sharePointFileUrl ? { cra0a_sharepointfileurl: sharePointFileUrl } : {}),

    // ✅ DriveItemId para matching futuro
    ...(driveItemId ? { cra0a_driveitemid: driveItemId } : {}),
  };

  // ✅ URL CORTA (100 chars) solo si entra
  if (sharePointUrl && sharePointUrl.length <= 100) {
    payload.cra0a_sharepointurl = sharePointUrl;
  } else if (sharePointUrl) {
    console.warn(
      `Omitiendo cra0a_sharepointurl porque supera 100 chars (len=${sharePointUrl.length}).`
    );
  }

  // ✅ Bind correcto según metadata:
  // NavigationProperty Name="cra0a_SubmittedBy"
  payload["cra0a_SubmittedBy@odata.bind"] = `/${usersEntitySet}(${userId})`;

  try {
    return await dvCreate(batchesSet, payload);
  } catch (err) {
    if (isLength100Error(err, "cra0a_sharepointurl")) {
      throw new Error(
        "Dataverse: cra0a_sharepointurl es de 100 chars. Dejá ese campo vacío o ampliá el tipo en Dataverse."
      );
    }
    throw err;
  }
}

async function listPaymentsByBatch(batchId) {
  const paymentsSet = process.env.DV_PAYMENTS_ENTITYSET || "cra0a_spm_paymentses";

  // lookup al batch: normalmente el lookup queda como _cra0a_batch_value
  // Si tu schema tiene otro nombre, lo ajustamos.
  const safeId = String(batchId).replace(/[{}]/g, "");
  const query =
    `$select=cra0a_spm_paymentsid,cra0a_sourcebank,cra0a_recipientcbu,cra0a_rownumber,cra0a_amount,cra0a_reason,cra0a_status,cra0a_errormessage,createdon` +
    `&$filter=_cra0a_batch_value eq ${safeId}` +
    `&$orderby=createdon desc&$top=200`;

  return dvGet(paymentsSet, query);
}


module.exports = {
  dvGet,
  dvCreate,
  createBatch,
  getSpmUserIdByEmail,
  listPaymentsByBatch,
};

