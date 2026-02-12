const express = require("express");
const { dvGet } = require("../services/dataverse");
const { listPaymentsByBatch } = require("../services/dataverse"); // si ya existe en otro archivo, ajustalo

const router = express.Router();

router.get("/batches", async (req, res) => {
  try {
    const batchesSet = process.env.DV_BATCHES_ENTITYSET || "cra0a_spm_batcheses";

    const data = await dvGet(
      batchesSet,
      "$select=cra0a_spm_batchesid,cra0a_filename,cra0a_status,createdon&$orderby=createdon desc&$top=50"
    );

    res.json(data);
  } catch (err) {
    const status = err?.response?.status || 500;
    const dvMsg = err?.response?.data?.error?.message;

    console.error("GET /api/dataverse/batches ERROR:", dvMsg || err?.message);

    res.status(500).json({
      error: dvMsg || err?.message || "Error en Dataverse al listar batches",
      status,
      details: err?.response?.data || null,
    });
  }
});

router.get("/batches/:batchId/payments", async (req, res) => {
  try {
    const batchId = req.params.batchId;
    const data = await listPaymentsByBatch(batchId);
    res.json({ ok: true, value: data.value ?? data });
  } catch (err) {
    res.status(500).json({ ok: false, error: err.message });
  }
});

module.exports = router;
