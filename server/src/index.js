const express = require("express"); 
const cors = require("cors");
require("dotenv").config();

const filesRoutes = require("./routes/files");
const dataverseRoutes = require("./routes/dataverse");

const app = express();

app.use(cors());
app.use(express.json());

app.get("/health", (_req, res) => res.json({ ok: true }));

app.use("/api/files", filesRoutes);
app.use("/api/dataverse", dataverseRoutes);

const port = process.env.PORT || 4000;
app.listen(port, () => console.log(`Server running on http://localhost:${port}`));
