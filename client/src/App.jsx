import { useEffect, useMemo, useRef, useState } from "react";
import axios from "axios";
import "./App.css";

const API = import.meta.env.VITE_API_BASE_URL || "http://localhost:4000";

const TEMPLATE_URL =
  import.meta.env.VITE_TEMPLATE_URL ||
  `https://mazalupmkt.sharepoint.com/:x:/s/MazalupAutomations/IQAeaKDLeMI3RJBixOitE9E6AbCOykoKpRT1aUnhaDOfM4k?e=ZhYIxf&download=1`;

export default function App() {
  const [activeTab, setActiveTab] = useState("upload"); // "upload" | "queue"

  // Upload
  const [file, setFile] = useState(null);
  const [isUploading, setIsUploading] = useState(false);
  const [uploadResult, setUploadResult] = useState(null);
  const [uploadError, setUploadError] = useState(null);
  const fileInputRef = useRef(null);

  // Queue
  const [batches, setBatches] = useState([]);
  const [selectedBatchId, setSelectedBatchId] = useState(null);
  const [selectedBatchName, setSelectedBatchName] = useState(null);
  const [payments, setPayments] = useState([]);
  const [queueError, setQueueError] = useState(null);

  // Modal detalle pago
  const [isModalOpen, setIsModalOpen] = useState(false);
  const [selectedPayment, setSelectedPayment] = useState(null);

  // ---------------- API calls ----------------
  async function refreshBatches() {
    try {
      const res = await axios.get(`${API}/api/dataverse/batches`);
      setBatches(res.data.value || []);
    } catch (err) {
      // Esto te va a mostrar el error real que el backend devuelva
      const msg =
        err?.response?.data?.error ||
        err?.response?.data?.message ||
        err?.message ||
        "Error al cargar archivos.";
      throw new Error(msg);
    }
  }


  // Alias para evitar el error: si en algún lado quedó "listBatches()", esto lo resuelve.
  const listBatches = refreshBatches;

  async function loadPayments(batchId, batchName = null) {
    setSelectedBatchId(batchId);
    if (batchName) setSelectedBatchName(batchName);

    const res = await axios.get(`${API}/api/dataverse/batches/${batchId}/payments`);
    setPayments(res.data.value || []);
  }

  // ---------------- Upload helpers ----------------
  function resetUploadUI() {
    setUploadError(null);
    setUploadResult(null);
  }

  function validateXlsx(f) {
    const name = f?.name?.toLowerCase?.() || "";
    return name.endsWith(".xlsx");
  }

  async function uploadFile(f) {
    resetUploadUI();

    if (!f) return;
    if (!validateXlsx(f)) {
      setUploadError("El archivo debe ser .xlsx");
      return;
    }

    setIsUploading(true);
    try {
      const form = new FormData();
      form.append("file", f);

      const res = await axios.post(`${API}/api/files/upload`, form, {
        headers: { "Content-Type": "multipart/form-data" },
      });

      setUploadResult(res.data);

      // Refresh archivos/batches después de un upload exitoso
      try {
        setFile(null);
        if (fileInputRef.current) fileInputRef.current.value = "";
        await refreshBatches();
      } catch (_) {}
    } catch (err) {
      const msg =
        err?.response?.data?.error ||
        err?.response?.data?.message ||
        err?.message ||
        "Error al subir el archivo.";
      setUploadError(msg);
    } finally {
      setIsUploading(false);
    }
  }

  function onPrimaryUploadClick() {
    if (isUploading) return;
    if (!file) {
      fileInputRef.current?.click();
      return;
    }
    uploadFile(file);
  }

  function onFileSelected(f) {
    setFile(f || null);
    resetUploadUI();
    if (f) uploadFile(f); // auto-upload
  }

  function onDrop(e) {
    e.preventDefault();
    if (isUploading) return;
    const f = e.dataTransfer?.files?.[0];
    if (f) onFileSelected(f);
  }

  function onDragOver(e) {
    e.preventDefault();
  }

  const fileLabel = useMemo(() => {
    if (!file) return "Todavía no cargaste ningún archivo.";
    return file.name;
  }, [file]);

  // ---------------- Queue polling ----------------
  useEffect(() => {
    // primera carga
    (async () => {
      try {
        setQueueError(null);
        await refreshBatches();
      } catch (e) {
        setQueueError(e?.message || "Error al cargar archivos.");
      }
    })();
  }, []);

  useEffect(() => {
    if (activeTab !== "queue") return;

    let cancelled = false;

    async function tick() {
      try {
        setQueueError(null);
        await refreshBatches();

        // Si hay uno seleccionado, refrescamos sus pagos
        if (selectedBatchId) {
          const res = await axios.get(`${API}/api/dataverse/batches/${selectedBatchId}/payments`);
          if (!cancelled) setPayments(res.data.value || []);
        }
      } catch (e) {
        if (!cancelled) setQueueError(e?.message || "Error al actualizar la cola.");
      }
    }

    // actualiza cada 5s
    const id = setInterval(tick, 5000);

    // y ejecuta una vez al entrar
    tick();

    return () => {
      cancelled = true;
      clearInterval(id);
    };
  }, [activeTab, selectedBatchId]);

  // ---------------- Modal helpers ----------------
  function openPaymentModal(p) {
    setSelectedPayment(p);
    setIsModalOpen(true);
  }

  function closePaymentModal() {
    setIsModalOpen(false);
    setSelectedPayment(null);
  }

  // Helpers para leer campos con formatos posibles
  function fmtMoney(v) {
    if (v === null || v === undefined || v === "") return "-";
    const n = Number(v);
    if (Number.isNaN(n)) return String(v);
    return n.toLocaleString("es-AR", { minimumFractionDigits: 2, maximumFractionDigits: 2 });
  }

  function getStatusLabel(p) {
    return (
      p?.["cra0a_status@OData.Community.Display.V1.FormattedValue"] ||
      p?._cra0a_status_label ||
      p?.cra0a_status ||
      p?.Status ||
      p?.status ||
      "-"
    );
  }

  function getErrorMessage(p) {
    return p?.cra0a_errormessage || p?.ErrorMessage || p?.errorMessage || "";
  }

  function getReason(p) {
    return p?.cra0a_reason || p?.Reason || p?.reason || "-";
  }

  function getRowNumber(p) {
    return p?.cra0a_rownumber ?? p?.RowNumber ?? p?.rowNumber ?? "-";
  }

  function getSourceBank(p) {
    return p?.cra0a_sourcebank || p?.SourceBank || p?.sourceBank || "-";
  }

  function getRecipientCBU(p) {
    return p?.cra0a_recipientcbu || p?.RecipientCBU || p?.recipientCbu || "-";
  }

  function getAmount(p) {
    return p?.cra0a_amount ?? p?.Amount ?? p?.amount ?? "-";
  }

  // ---------------- UI ----------------
  return (
    <div className="app">
      {/* NAVBAR */}
      <header className="navbar">
        <div className="navbar-inner">
          <div className="brand">
            <div className="brand-badge" />
            <div className="brand-text">
              <div className="brand-title">Sistema de Pagos Masivos</div>
              <div className="brand-subtitle">Transferencias y monitoreo en tiempo real</div>
            </div>
          </div>

          <nav className="tabs" role="tablist" aria-label="Navegación">
            <button
              className={`tab-btn ${activeTab === "upload" ? "active" : ""}`}
              onClick={() => setActiveTab("upload")}
              role="tab"
              aria-selected={activeTab === "upload"}
            >
              Cargar Transferencias
            </button>

            <button
              className={`tab-btn ${activeTab === "queue" ? "active" : ""}`}
              onClick={() => setActiveTab("queue")}
              role="tab"
              aria-selected={activeTab === "queue"}
            >
              Cola de Pagos
            </button>
          </nav>
        </div>
      </header>

      <main className="container">
        {activeTab === "upload" ? (
          <>
            <div className="page-title">Transferencias Masivas</div>
            <div className="page-subtitle">
              Descargá la plantilla, completala y subila. El sistema valida el formato y carga los pagos automáticamente.
            </div>

            <div className="grid">
              {/* LEFT: ACCIONES */}
              <section className="card">
                <h3>ACCIONES</h3>

                <div className="actions">
                  <a className="btn ghost" href={TEMPLATE_URL} target="_blank" rel="noreferrer">
                    ⬇️ Descargar Plantilla
                  </a>

                  <div
                    className="dropzone"
                    onDrop={onDrop}
                    onDragOver={onDragOver}
                    role="region"
                    aria-label="Zona para arrastrar y soltar archivo"
                  >
                    <div className="file-pill">
                      📄 <span className="file-pill-text">{fileLabel}</span>
                    </div>

                    <button
                      className="btn primary full"
                      type="button"
                      onClick={onPrimaryUploadClick}
                      disabled={isUploading}
                    >
                      {isUploading ? "Subiendo..." : "Cargar Transferencias"}
                    </button>

                    <input
                      ref={fileInputRef}
                      type="file"
                      accept=".xlsx"
                      style={{ display: "none" }}
                      onChange={(e) => onFileSelected(e.target.files?.[0] || null)}
                    />

                    <div className="hint">
                      Tip: también podés <b>arrastrar y soltar</b> el Excel acá. Solo se acepta <b>.xlsx</b>.
                    </div>
                  </div>

                  {uploadError && (
                    <div className="alert err">
                      <div className="alert-title">❌ Error</div>
                      <div>{uploadError}</div>
                    </div>
                  )}

                  {uploadResult && (
                    <div className="alert ok">
                      <div className="alert-title">✅ Archivo cargado</div>
                      <div>El lote fue enviado para procesarse.</div>
                    </div>
                  )}
                </div>
              </section>

              {/* RIGHT: INSTRUCCIONES (restauradas) */}
              <section className="card">
                <h3>CÓMO REALIZAR TRANSFERENCIAS MASIVAS</h3>

                <div className="steps">
                  <div className="step">
                    <div className="step-num">1</div>
                    <div>
                      <div className="step-title">Descargar Plantilla</div>
                      <div className="step-desc">
                        Presioná en <b>Descargar Plantilla</b> para obtener el Excel oficial.
                      </div>
                    </div>
                  </div>

                  <div className="step">
                    <div className="step-num">2</div>
                    <div>
                      <div className="step-title">Completar la plantilla</div>
                      <div className="step-desc">
                        Completá todas las filas con la info de las transferencias. No cambies los nombres de columnas.
                      </div>
                    </div>
                  </div>

                  <div className="step">
                    <div className="step-num">3</div>
                    <div>
                      <div className="step-title">Cargar Transferencias</div>
                      <div className="step-desc">
                        Presioná <b>Cargar Transferencias</b> y seleccioná el archivo. Se sube automáticamente.
                      </div>
                    </div>
                  </div>

                  <div className="step">
                    <div className="step-num">4</div>
                    <div>
                      <div className="step-title">Verificar creación del lote</div>
                      <div className="step-desc">
                        Si el formato es correcto, en 2-3 minutos se crearán los <b>Pagos</b> en la cola a procesar.
                      </div>
                    </div>
                  </div>

                  <div className="step">
                    <div className="step-num">5</div>
                    <div>
                      <div className="step-title">Procesar pagos</div>
                      <div className="step-desc">
                        Luego, en <b>Cola de Pagos</b> vas a poder monitorear el estado en tiempo real.
                      </div>
                    </div>
                  </div>
                </div>

                <div className="hint" style={{ marginTop: 12 }}>
                  Nota: si la plantilla no coincide, el archivo se marca como <b>Failed</b> con el mensaje de error.
                </div>
              </section>
            </div>
          </>
        ) : (
          <>
            <div className="page-title">Cola de Pagos</div>
            <div className="page-subtitle">
              Seleccioná un archivo para ver sus pagos. Se actualiza automáticamente cada 5s.
            </div>

            <div className="grid queue-grid">
              {/* LEFT: ARCHIVOS */}
              <section className="card">
                <div className="card-head">
                  <h3>ARCHIVOS</h3>
                  <button
                    className="btn"
                    onClick={async () => {
                      try {
                        setQueueError(null);
                        await listBatches(); // <- acá estaba el error si no existía
                      } catch (e) {
                        setQueueError(e?.message || "Error al refrescar archivos.");
                      }
                    }}
                  >
                    Refrescar
                  </button>
                </div>

                {queueError && (
                  <div className="alert err" style={{ marginTop: 10 }}>
                    <div className="alert-title">❌ Error</div>
                    <div>{queueError}</div>
                  </div>
                )}

                <div className="hint" style={{ marginTop: 10 }}>
                  Seleccioná un archivo para ver sus pagos asociados.
                </div>

                <div className="list" style={{ marginTop: 10 }}>
                  {batches.length === 0 ? (
                    <div className="empty">
                      <div className="empty-title">No hay archivos todavía.</div>
                      <div className="empty-desc">Subí un Excel en “Cargar Transferencias”.</div>
                    </div>
                  ) : (
                    batches.map((b) => {
                      const id =
                        b[`${import.meta.env.VITE_DV_BATCH_ID_FIELD || "cra0a_spm_batchesid"}`] ||
                        b.batchid ||
                        b.id;

                      const name = b.cra0a_filename || "Archivo";
                      const status =
                        b["cra0a_status@OData.Community.Display.V1.FormattedValue"] || b._cra0a_status_label || b.cra0a_status;

                      const isSelected = id === selectedBatchId;

                      
                      return (
                        <button
                          key={id}
                          className={`list-item ${isSelected ? "selected" : ""}`}
                          onClick={() => loadPayments(id, name)}
                          title={name}
                        >
                          <div className="list-item-main">
                            <div className="list-item-title">{name}</div>
                            <div className="list-item-sub">{String(status)}</div>
                          </div>
                        </button>
                      );
                    })
                  )}
                </div>
              </section>

              {/* RIGHT: PAGOS */}
              <section className="card">
                <div className="card-head">
                  <h3>PAGOS</h3>
                  <div className="hint" style={{ margin: 0 }}>
                    Archivo: {selectedBatchName || "-"}
                  </div>
                </div>

                {!selectedBatchId ? (
                  <div className="empty" style={{ marginTop: 10 }}>
                    <div className="empty-title">Seleccioná un archivo</div>
                    <div className="empty-desc">Elegí uno en la columna de la izquierda para listar sus pagos.</div>
                  </div>
                ) : payments.length === 0 ? (
                  <div className="empty" style={{ marginTop: 10 }}>
                    <div className="empty-title">No hay pagos todavía.</div>
                    <div className="empty-desc">Esperá unos minutos a que se generen los pagos.</div>
                  </div>
                ) : (
                  <div className="payments" style={{ marginTop: 10 }}>
                    <div className="payments-head">
                      <div>Fila</div>
                      <div>Monto</div>
                      <div>Estado</div>
                      <div></div>
                    </div>

                    {payments.map((p, idx) => {
                      const row = getRowNumber(p);
                      const amount = fmtMoney(getAmount(p));
                      const status = getStatusLabel(p);
                      const hasErr = Boolean(getErrorMessage(p));

                      return (
                        <div key={p?.cra0a_spm_paymentsid || idx} className="payment-row">
                          <div className="cell strong">{row}</div>
                          <div className="cell">{amount}</div>
                          <div className={`cell badge ${hasErr ? "bad" : "ok"}`}>{String(status)}</div>
                          <div className="cell right">
                            <button className="btn small" onClick={() => openPaymentModal(p)}>
                              Ver detalle
                            </button>
                          </div>
                        </div>
                      );
                    })}
                  </div>
                )}
              </section>
            </div>
          </>
        )}
      </main>

      {/* MODAL DETALLE */}
      {isModalOpen && (
        <div className="modal-backdrop" role="dialog" aria-modal="true" onClick={closePaymentModal}>
          <div className="modal" onClick={(e) => e.stopPropagation()}>
            <div className="modal-head">
              <div className="modal-title">Detalle del pago</div>
              <button className="modal-x" onClick={closePaymentModal} aria-label="Cerrar">
                ✕
              </button>
            </div>

            <div className="modal-body">
              {!selectedPayment ? (
                <div className="hint">Sin datos.</div>
              ) : (
                <div className="kv">
                  <div className="kv-row">
                    <div className="kv-k">SourceBank</div>
                    <div className="kv-v">{getSourceBank(selectedPayment)}</div>
                  </div>
                  <div className="kv-row">
                    <div className="kv-k">Recipient CBU</div>
                    <div className="kv-v">{getRecipientCBU(selectedPayment)}</div>
                  </div>
                  <div className="kv-row">
                    <div className="kv-k">Row Number</div>
                    <div className="kv-v">{getRowNumber(selectedPayment)}</div>
                  </div>
                  <div className="kv-row">
                    <div className="kv-k">Monto</div>
                    <div className="kv-v">{fmtMoney(getAmount(selectedPayment))}</div>
                  </div>
                  <div className="kv-row">
                    <div className="kv-k">Motivo</div>
                    <div className="kv-v">{getReason(selectedPayment)}</div>
                  </div>
                  <div className="kv-row">
                    <div className="kv-k">Status</div>
                    <div className="kv-v">{getStatusLabel(selectedPayment)}</div>
                  </div>

                  {getErrorMessage(selectedPayment) ? (
                    <div className="kv-row">
                      <div className="kv-k">Error Message</div>
                      <div className="kv-v errtext">{getErrorMessage(selectedPayment)}</div>
                    </div>
                  ) : null}

                  <details style={{ marginTop: 12 }}>
                    <summary className="hint" style={{ cursor: "pointer" }}>
                      Ver JSON completo
                    </summary>
                    <pre className="json" style={{ marginTop: 10 }}>
                      {JSON.stringify(selectedPayment, null, 2)}
                    </pre>
                  </details>
                </div>
              )}
            </div>

            <div className="modal-foot">
              <button className="btn" onClick={closePaymentModal}>
                Cerrar
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
