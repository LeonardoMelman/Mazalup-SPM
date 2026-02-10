const axios = require("axios");

/**
 * Obtiene token OAuth2 con client credentials (v2 endpoint)
 *
 * Importante:
 * - En v2, el scope para client_credentials debe ser "<RESOURCE>/.default"
 * - Podés pasar:
 *    - "https://graph.microsoft.com"  (y se convierte a "https://graph.microsoft.com/.default")
 *    - "https://org.crm.dynamics.com" (y se convierte a "https://org.crm.dynamics.com/.default")
 *    - o directamente "https://.../.default" si ya lo tenés así
 *
 * @param {string} resourceOrScope Ej: "https://graph.microsoft.com" o "https://ORG.crm.dynamics.com" o "https://.../.default"
 */
async function getClientCredentialsToken(resourceOrScope) {
  const tenantId = process.env.AZURE_TENANT_ID;
  const clientId = process.env.AZURE_CLIENT_ID;
  const clientSecret = process.env.AZURE_CLIENT_SECRET;

  if (!tenantId || !clientId || !clientSecret) {
    throw new Error(
      "Faltan AZURE_TENANT_ID / AZURE_CLIENT_ID / AZURE_CLIENT_SECRET en .env"
    );
  }

  if (!resourceOrScope) {
    throw new Error("Falta resourceOrScope para getClientCredentialsToken()");
  }

  const url = `https://login.microsoftonline.com/${tenantId}/oauth2/v2.0/token`;

  // Normaliza: si te pasan base url (con o sin / final) => agrega /.default
  // Si ya te pasan ".../.default" => lo deja igual
  let scope = String(resourceOrScope).trim();

  if (!scope.endsWith("/.default")) {
    scope = scope.replace(/\/$/, ""); // quita slash final si existe
    scope = `${scope}/.default`;
  }

  const body = new URLSearchParams();
  body.append("client_id", clientId);
  body.append("client_secret", clientSecret);
  body.append("grant_type", "client_credentials");
  body.append("scope", scope);

  const { data } = await axios.post(url, body.toString(), {
    headers: { "Content-Type": "application/x-www-form-urlencoded" },
  });

  return data.access_token;
}

module.exports = { getClientCredentialsToken };
