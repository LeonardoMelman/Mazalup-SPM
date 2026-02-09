const express = require("express");
const multer = require("multer");
const { uploadToSharePoint } = require("../services/sharepoint");

const router = express.Router();
const upload = multer({ storage: multer.memoryStorage() });

router.post("/upload", upload.single("file"), async (req, res) => {
  try {
    if (!req.file) return res.status(400).json({ error: "Falta archivo" });

    const result = await uploadToSharePoint({
      fileBuffer: req.file.buffer,
      fileName: req.file.originalname
    });

    res.json({
      ok: true,
      sharepoint: {
        id: result.id,
        name: result.name,
        webUrl: result.webUrl
      }
    });
  } catch (err) {
    res.status(500).json({ ok: false, error: err.message });
  }
});

module.exports = router;
