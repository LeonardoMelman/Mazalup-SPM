import { useEffect, useState } from "react";
import axios from "axios";

const API = import.meta.env.VITE_API_BASE_URL || "http://localhost:4000";

export default function App() {
  const [file, setFile] = useState(null);
  const [uploadResult, setUploadResult] = useState(null);
  const [batches, setBatches] = useState([]);
  const [selectedBatchId, setSelectedBatchId] = useState(null);
  const [payments, setPayments] = useState([]);

  async function refreshBatches() {
    const res = await axios.get(`${API}/api/dataverse/batches`);
    setBatches(res.data.value || []);
  }

  async function loadPayments(batchId) {
    setSelectedBatchId(batchId);
    const res = await axios.get(`${API}/api/dataverse/batches/${batchId}/payments`);
    setPayments(res.data.value || []);
  }

  async function handleUpload(e) {
    e.preventDefault();
    if (!file) return;

    const form = new FormData();
    form.append("file", file);

    const res = await axios.post(`${API}/api/files/upload`, form, {
      headers: { "Content-Type": "multipart/form-data" }
    });

    setUploadResult(res.data);
  }

  useEffect(() => {
    refreshBatches();
  }, []);

  return (
    <div style={{ fontFamily: "sans-serif", padding: 20, maxWidth: 1100, margin: "0 auto" }}>
      <h1>Sistema de Pagos Masivos</h1>

      <section style={{ padding: 12, border: "1px solid #ddd", borderRadius: 8, marginBottom: 16 }}>
        <h2>1) Subir Excel a SharePoint</h2>
        <form onSubmit={handleUpload}>
          <input
            type="file"
            accept=".xlsx"
            onChange={(e) => setFile(e.target.files?.[0] || null)}
          />
          <button style={{ marginLeft: 8 }} type="submit">Subir</button>
        </form>

        {uploadResult && (
          <pre style={{ background: "#f6f6f6", padding: 12, borderRadius: 8, marginTop: 12 }}>
            {JSON.stringify(uploadResult, null, 2)}
          </pre>
        )}
      </section>

      <section style={{ display: "grid", gridTemplateColumns: "1fr 1fr", gap: 16 }}>
        <div style={{ padding: 12, border: "1px solid #ddd", borderRadius: 8 }}>
          <h2>2) Batches (Dataverse)</h2>
          <button onClick={refreshBatches}>Refrescar</button>
          <ul>
            {batches.map((b) => (
              <li key={b[`${import.meta.env.VITE_DV_BATCH_ID_FIELD || "maz_batchid"}`] || b.batchid || b.id}>
                <button
                  onClick={() =>
                    loadPayments(
                      b[`${import.meta.env.VITE_DV_BATCH_ID_FIELD || "maz_batchid"}`] || b.batchid || b.id
                    )
                  }
                >
                  Ver Payments
                </button>{" "}
                {JSON.stringify(b)}
              </li>
            ))}
          </ul>
        </div>

        <div style={{ padding: 12, border: "1px solid #ddd", borderRadius: 8 }}>
          <h2>3) Payments del Batch seleccionado</h2>
          <div>Batch: {selectedBatchId || "-"}</div>
          <ul>
            {payments.map((p, idx) => (
              <li key={idx}>
                {JSON.stringify(p)}
              </li>
            ))}
          </ul>
        </div>
      </section>
    </div>
  );
}
