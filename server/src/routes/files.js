const express = require("express");
const multer = require("multer");
const router = express.Router();

const { uploadToSharePoint } = require("../services/sharepoint");
const { createBatch } = require("../services/dataverse");

const upload = multer({ storage: multer.memoryStorage() });

router.post("/upload", upload.single("file"), async (req, res) => {
  try {
    if (!req.file) return res.status(400).json({ ok: false, error: "No file provided" });

    const originalName = req.file.originalname;
    if (!originalName) return res.status(400).json({ ok: false, error: "Missing file originalname" });

    // 1) Subir a SharePoint
    const sp = await uploadToSharePoint(req.file, originalName);

    // 2) Crear fila en Dataverse
    const batch = await createBatch({
      filename: originalName,
      sharePointFileUrl: sp.webUrl || sp.webUrlClean || "",
      sharePointUrl: sp.webUrlShort || "",
      driveItemId: sp.driveItemId || "",     // ✅ NUEVO
      submittedByEmail: "robot@mazalup.com",
    });

    return res.json({
      ok: true,
      sharepoint: sp,
      dataverseBatch: batch,
    });
  } catch (err) {
    console.error(err);
    return res.status(500).json({ ok: false, error: err.message });
  }
});

module.exports = router;
