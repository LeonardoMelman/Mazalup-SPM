const axios = require("axios");
const { getClientCredentialsToken } = require("./auth");

/**
 * Dataverse Web API:
 * base: https://{org}.crm.dynamics.com/api/data/v9.2
 */
function getDvBaseUrl() {
  const base = process.env.DATAVERSE_BASE_URL; // ej: https://xxx.crm.dynamics.com
  if (!base) throw new Error("Falta DATAVERSE_BASE_URL en .env");
  return `${base.replace(/\/$/, "")}/api/data/v9.2`;
}

async function dvGet(path) {
  const token = await getClientCredentialsToken(`${process.env.DATAVERSE_BASE_URL}/.default`);
  const url = `${getDvBaseUrl()}${path}`;

  const { data } = await axios.get(url, {
    headers: {
      Authorization: `Bearer ${token}`,
      Accept: "application/json",
      "OData-MaxVersion": "4.0",
      "OData-Version": "4.0"
    }
  });

  return data;
}

/**
 * Listar batches (tabla Dataverse)
 * OJO: reemplazar entitySetName por el nombre real (plural) de tu tabla.
 */
async function listBatches() {
  const entitySetName = process.env.DV_BATCHES_ENTITYSET; // ej: "maz_batches"
  if (!entitySetName) throw new Error("Falta DV_BATCHES_ENTITYSET en .env");

  // Seleccioná campos reales que existan
  return dvGet(`/${entitySetName}?$top=50&$orderby=createdon desc`);
}

async function listPaymentsByBatch(batchId) {
  const entitySetName = process.env.DV_PAYMENTS_ENTITYSET; // ej: "maz_payments"
  const lookupField = process.env.DV_PAYMENT_BATCH_LOOKUP; // ej: "_maz_batch_value"

  if (!entitySetName || !lookupField) {
    throw new Error("Faltan DV_PAYMENTS_ENTITYSET o DV_PAYMENT_BATCH_LOOKUP en .env");
  }

  const filter = encodeURIComponent(`${lookupField} eq ${batchId}`);
  return dvGet(`/${entitySetName}?$filter=${filter}&$top=200`);
}

module.exports = { listBatches, listPaymentsByBatch };
