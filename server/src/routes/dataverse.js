const express = require("express");
const { listBatches, listPaymentsByBatch } = require("../services/dataverse");

const router = express.Router();

router.get("/batches", async (_req, res) => {
  try {
    const data = await listBatches();
    res.json({ ok: true, value: data.value ?? data });
  } catch (err) {
    res.status(500).json({ ok: false, error: err.message });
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
