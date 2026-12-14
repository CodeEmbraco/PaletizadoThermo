import { useEffect, useRef, useState } from "react";
import { useSelector } from "react-redux";
import toast from "react-hot-toast";
import {
  clearMockRequestLogs,
  getDevScenarios,
  getMockRequestLogs,
  isDevModeAllowed,
  isDevModeEnabled,
  resetDevScenarios,
  setDevModeEnabled,
  subscribeDevConfig,
  subscribeMockRequestLogs,
  updateDevScenarios,
} from "./devModeConfig";
import {
  buildMockQrGenealogy,
  resetMockDatabase,
} from "./mockDatabase";
import { buildQrThermoLabel } from "../utils/qrThermoLabel";
import { selectOrderSelected, palletAmount as selectPalletAmount } from "../store/slice/orderSelectedSlice";
import { selectComponents, selectPallet } from "../store/slice/palletsSlice";

// Emula un escáner HID real disparando eventos keydown en document (<120ms entre teclas)
// para probar el mismo flujo de useScanDetection sin hardware físico.
function simulateHidScan(code) {
  const clean = String(code || "").trim();
  if (!clean) return;

  if (document.activeElement && typeof document.activeElement.blur === "function") {
    document.activeElement.blur();
  }

  for (const ch of clean) {
    document.dispatchEvent(
      new KeyboardEvent("keydown", {
        key: ch,
        bubbles: true,
        cancelable: true,
      })
    );
  }
  document.dispatchEvent(
    new KeyboardEvent("keydown", {
      key: "Enter",
      code: "Enter",
      keyCode: 13,
      bubbles: true,
      cancelable: true,
    })
  );
}

const TABS = [
  { key: "scanner", label: "Escáner" },
  { key: "scenarios", label: "Escenarios" },
  { key: "requests", label: "Requests" },
];

export default function DevModePanel() {
  const allowed = isDevModeAllowed();
  const [enabled, setEnabled] = useState(() => isDevModeEnabled());
  const [open, setOpen] = useState(false);
  const [activeTab, setActiveTab] = useState("scanner");
  const [scenarios, setScenarios] = useState(() => getDevScenarios());
  const [logs, setLogs] = useState(() => getMockRequestLogs());
  const [customCode, setCustomCode] = useState("");

  const palletSeqRef = useRef(101);
  const unitSeqRef = useRef(1);

  const orderSelected = useSelector(selectOrderSelected);
  const palletSelected = useSelector(selectPallet);
  const componentsList = useSelector(selectComponents);
  const targetPalletAmount = useSelector(selectPalletAmount);

  useEffect(() => {
    const unsubCfg = subscribeDevConfig(() => {
      setEnabled(isDevModeEnabled());
      setScenarios(getDevScenarios());
    });
    const unsubLogs = subscribeMockRequestLogs((nextLogs) => {
      setLogs(nextLogs);
    });
    return () => {
      unsubCfg();
      unsubLogs();
    };
  }, []);

  if (!allowed) return null;

  const expectedProduct = (orderSelected?.matnr?.slice(-9) || "515380130").toUpperCase();
  const lastMountedSerial =
    componentsList.length > 0
      ? componentsList[componentsList.length - 1]?.condenser_unit_serial
      : null;

  const handleToggleDevMode = (nextValue) => {
    setDevModeEnabled(nextValue);
    window.location.reload();
  };

  const handleScanNewPallet = () => {
    const code = `PLT26${String(palletSeqRef.current++).padStart(4, "0")}`;
    simulateHidScan(code);
  };

  const handleScanValidComponent = () => {
    const suffix = String(unitSeqRef.current++).padStart(4, "0");
    const serial = `${expectedProduct}26DV${suffix}`;
    simulateHidScan(serial);
  };

  const handleScanWrongMaterialComponent = () => {
    const wrongPn = expectedProduct === "515380130" ? "515380100" : "515380130";
    const suffix = String(unitSeqRef.current++).padStart(4, "0");
    simulateHidScan(`${wrongPn}26DV${suffix}`);
  };

  const handleScanDuplicateComponent = () => {
    const target = lastMountedSerial || `${expectedProduct}26CL0001`;
    simulateHidScan(target);
  };

  const handleScanPrintedQr = (tampered = false) => {
    const serial = lastMountedSerial || `${expectedProduct}26DV0001`;
    const sn8 = serial.slice(-8);
    const rawLines = buildMockQrGenealogy(sn8, "ok", expectedProduct);
    let label = buildQrThermoLabel(rawLines);
    if (tampered) {
      label = label.replace("519002200", "999999999");
    }
    simulateHidScan(label);
  };

  const handleCustomScanSubmit = (e) => {
    e.preventDefault();
    if (!customCode.trim()) return;
    simulateHidScan(customCode);
    setCustomCode("");
  };

  const handleResetDb = () => {
    resetMockDatabase();
    clearMockRequestLogs();
    toast.success("Base de datos mock restablecida");
  };

  if (!enabled) {
    return (
      <div className="fixed bottom-3 left-3 z-[60]">
        <button
          type="button"
          onClick={() => handleToggleDevMode(true)}
          className="w-8 h-8 rounded-full flex items-center justify-center bg-slate-800/80 text-amber-300 border border-amber-400/40 shadow-md opacity-40 hover:opacity-100 hover:bg-slate-700 transition"
          aria-label="Activar Modo Developer"
          title="DEV MODE: OFF — Activar Modo Developer (intercepta todas las APIs productivas)"
        >
          <svg
            xmlns="http://www.w3.org/2000/svg"
            viewBox="0 0 24 24"
            fill="none"
            stroke="currentColor"
            strokeWidth="2"
            strokeLinecap="round"
            strokeLinejoin="round"
            className="w-4 h-4"
            aria-hidden="true"
          >
            <polyline points="16 18 22 12 16 6" />
            <polyline points="8 6 2 12 8 18" />
          </svg>
        </button>
      </div>
    );
  }

  return (
    <div className="fixed bottom-3 left-3 z-[60] flex flex-col items-start gap-2 font-sans">
      {open && (
        <div className="w-[380px] max-w-[calc(100vw-24px)] bg-slate-900 text-slate-100 rounded-xl shadow-2xl border border-amber-400/60 overflow-hidden">
          {/* Header */}
          <div className="flex items-center justify-between px-3.5 py-2.5 bg-amber-400 text-slate-950">
            <div className="flex items-center gap-2">
              <span className="inline-block w-2.5 h-2.5 rounded-full bg-emerald-700 animate-pulse" />
              <div>
                <div className="text-xs font-extrabold tracking-wide uppercase">
                  Modo Developer
                </div>
                <div className="text-[10px] font-semibold opacity-80">
                  APIs simuladas — 0 requests a productivo
                </div>
              </div>
            </div>
            <button
              type="button"
              onClick={() => setOpen(false)}
              className="px-2 py-0.5 rounded text-xs font-bold bg-slate-950/15 hover:bg-slate-950/25"
            >
              Cerrar
            </button>
          </div>

          {/* Tabs */}
          <div className="flex border-b border-slate-700 bg-slate-800/80">
            {TABS.map((tab) => (
              <button
                key={tab.key}
                type="button"
                onClick={() => setActiveTab(tab.key)}
                className={`flex-1 py-2 text-xs font-semibold transition ${
                  activeTab === tab.key
                    ? "text-amber-300 border-b-2 border-amber-400 bg-slate-900/60"
                    : "text-slate-400 hover:text-slate-200"
                }`}
              >
                {tab.label}
                {tab.key === "requests" && logs.length > 0 ? ` (${logs.length})` : ""}
              </button>
            ))}
          </div>

          {/* Body */}
          <div className="p-3 max-h-[420px] overflow-y-auto text-xs space-y-3">
            {activeTab === "scanner" && (
              <>
                <div className="rounded-lg bg-slate-800 p-2.5 border border-slate-700 space-y-1">
                  <div className="flex justify-between">
                    <span className="text-slate-400">Orden:</span>
                    <span className="font-mono font-semibold text-amber-300">
                      {orderSelected?.aufnr || "Sin seleccionar (abre Órdenes)"}
                    </span>
                  </div>
                  <div className="flex justify-between">
                    <span className="text-slate-400">Producto:</span>
                    <span className="font-mono">{orderSelected?.matnr ? expectedProduct : "—"}</span>
                  </div>
                  <div className="flex justify-between">
                    <span className="text-slate-400">Pallet:</span>
                    <span className="font-mono">
                      {palletSelected?.identifier || "—"}
                      {palletSelected?.identifier
                        ? ` (${componentsList.length}/${targetPalletAmount || "?"})`
                        : ""}
                    </span>
                  </div>
                </div>

                {/* Paso 1: Pallet */}
                <div>
                  <div className="text-[11px] uppercase tracking-wider text-slate-400 font-semibold mb-1.5">
                    1. Escanear Pallet
                  </div>
                  <div className="grid grid-cols-2 gap-1.5">
                    <button
                      type="button"
                      onClick={handleScanNewPallet}
                      className="px-2 py-1.5 rounded bg-emerald-600 hover:bg-emerald-500 text-white font-semibold"
                    >
                      Pallet nuevo
                    </button>
                    <button
                      type="button"
                      onClick={() => simulateHidScan("PLT26OPEN01")}
                      className="px-2 py-1.5 rounded bg-sky-600 hover:bg-sky-500 text-white font-semibold"
                    >
                      Abierto (2/4)
                    </button>
                    <button
                      type="button"
                      onClick={() => simulateHidScan("PLT26CLOSED")}
                      className="px-2 py-1.5 rounded bg-slate-700 hover:bg-slate-600 text-slate-100 font-semibold"
                    >
                      Pallet cerrado
                    </button>
                    <button
                      type="button"
                      onClick={() => simulateHidScan("515380130")}
                      className="px-2 py-1.5 rounded bg-rose-700/80 hover:bg-rose-600 text-white font-semibold"
                    >
                      Numérico inválido
                    </button>
                  </div>
                </div>

                {/* Paso 2: Validar producto del pallet */}
                <div>
                  <div className="text-[11px] uppercase tracking-wider text-slate-400 font-semibold mb-1.5">
                    2. Validar Producto del Pallet
                  </div>
                  <div className="grid grid-cols-2 gap-1.5">
                    <button
                      type="button"
                      onClick={() => simulateHidScan(expectedProduct)}
                      className="px-2 py-1.5 rounded bg-emerald-600 hover:bg-emerald-500 text-white font-semibold"
                    >
                      Válido ({expectedProduct})
                    </button>
                    <button
                      type="button"
                      onClick={() => simulateHidScan("999999999")}
                      className="px-2 py-1.5 rounded bg-rose-700/80 hover:bg-rose-600 text-white font-semibold"
                    >
                      Incorrecto
                    </button>
                  </div>
                </div>

                {/* Paso 3: Componentes */}
                <div>
                  <div className="text-[11px] uppercase tracking-wider text-slate-400 font-semibold mb-1.5">
                    3. Escanear Componente (CDU)
                  </div>
                  <div className="grid grid-cols-2 gap-1.5">
                    <button
                      type="button"
                      onClick={handleScanValidComponent}
                      className="col-span-2 px-2 py-1.5 rounded bg-emerald-600 hover:bg-emerald-500 text-white font-semibold"
                    >
                      + Montar componente válido
                    </button>
                    <button
                      type="button"
                      onClick={handleScanWrongMaterialComponent}
                      className="px-2 py-1.5 rounded bg-amber-600 hover:bg-amber-500 text-white font-semibold"
                    >
                      Material distinto
                    </button>
                    <button
                      type="button"
                      onClick={handleScanDuplicateComponent}
                      className="px-2 py-1.5 rounded bg-rose-700/80 hover:bg-rose-600 text-white font-semibold"
                    >
                      Serial duplicado
                    </button>
                  </div>
                </div>

                {/* Paso 4: Validar QR impreso */}
                <div>
                  <div className="text-[11px] uppercase tracking-wider text-slate-400 font-semibold mb-1.5">
                    4. Re-escaneo Etiqueta QR Impresa
                  </div>
                  <div className="grid grid-cols-2 gap-1.5">
                    <button
                      type="button"
                      onClick={() => handleScanPrintedQr(false)}
                      className="px-2 py-1.5 rounded bg-indigo-600 hover:bg-indigo-500 text-white font-semibold"
                    >
                      QR válido (OK)
                    </button>
                    <button
                      type="button"
                      onClick={() => handleScanPrintedQr(true)}
                      className="px-2 py-1.5 rounded bg-rose-700/80 hover:bg-rose-600 text-white font-semibold"
                    >
                      QR alterado (Error)
                    </button>
                  </div>
                </div>

                {/* Escaneo libre */}
                <form onSubmit={handleCustomScanSubmit} className="flex gap-1.5 pt-1">
                  <input
                    type="text"
                    value={customCode}
                    onChange={(e) => setCustomCode(e.target.value)}
                    placeholder="Código libre para escanear..."
                    className="flex-1 rounded bg-slate-800 border border-slate-600 px-2 py-1.5 text-xs text-white placeholder-slate-400 focus:border-amber-400 focus:outline-none"
                  />
                  <button
                    type="submit"
                    className="px-3 py-1.5 rounded bg-amber-400 hover:bg-amber-300 text-slate-950 font-bold"
                  >
                    Scan
                  </button>
                </form>
              </>
            )}

            {activeTab === "scenarios" && (
              <div className="space-y-2.5">
                <ScenarioSelect
                  label="PLIS-RESULT"
                  value={scenarios.plisResult}
                  onChange={(v) => updateDevScenarios({ plisResult: v })}
                  options={[
                    { value: "ok", label: "OK (status 1)" },
                    { value: "fail", label: "Error (status 0)" },
                    { value: "missing", label: "Sin prueba (vacío)" },
                  ]}
                />
                <ScenarioSelect
                  label="DAQSYS"
                  value={scenarios.daqsys}
                  onChange={(v) => updateDevScenarios({ daqsys: v })}
                  options={[
                    { value: "ok", label: "OK (status 1)" },
                    { value: "fail", label: "Error (status 0)" },
                    { value: "missing", label: "Sin prueba (vacío)" },
                  ]}
                />
                <ScenarioSelect
                  label="ECMFAN (Torque)"
                  value={scenarios.ecmfan}
                  onChange={(v) => updateDevScenarios({ ecmfan: v })}
                  options={[
                    { value: "ok", label: "OK (aprobado)" },
                    { value: "fail", label: "Error (rechazado)" },
                  ]}
                />
                <ScenarioSelect
                  label="Cámara Thermo CDU"
                  value={scenarios.thermoCamera}
                  onChange={(v) => updateDevScenarios({ thermoCamera: v })}
                  options={[
                    { value: "ok", label: "OK (aprobado)" },
                    { value: "fail", label: "Error (rechazado)" },
                  ]}
                />
                <ScenarioSelect
                  label="Genealogía QR"
                  value={scenarios.genealogy}
                  onChange={(v) => updateDevScenarios({ genealogy: v })}
                  options={[
                    { value: "ok", label: "OK (completa y válida)" },
                    { value: "length_error", label: "Error longitud (Fan SN)" },
                    { value: "missing_component", label: "Falta CompressorSTG2" },
                    { value: "duplicate_sn", label: "SN duplicado (Inverter)" },
                  ]}
                />
                <ScenarioSelect
                  label="SAP Notify / Reprocess"
                  value={scenarios.sapNotify}
                  onChange={(v) => updateDevScenarios({ sapNotify: v })}
                  options={[
                    { value: "ok", label: "OK (exitoso)" },
                    { value: "error", label: "Error de SAP" },
                  ]}
                />
                <ScenarioSelect
                  label="Latencia simulada"
                  value={String(scenarios.latencyMs)}
                  onChange={(v) => updateDevScenarios({ latencyMs: Number(v) })}
                  options={[
                    { value: "0", label: "0 ms (instantáneo)" },
                    { value: "150", label: "150 ms (normal)" },
                    { value: "600", label: "600 ms (lento)" },
                    { value: "1500", label: "1500 ms (muy lento)" },
                  ]}
                />

                <div className="rounded bg-slate-800 border border-slate-700 p-2 text-[11px] text-slate-300">
                  Contraseña admin por defecto en Dev Mode (Cierre de mes / Reprocesar) si no hay <code>.env</code>:{" "}
                  <span className="font-mono font-bold text-amber-300">dev</span>
                </div>

                <div className="flex gap-2 pt-1">
                  <button
                    type="button"
                    onClick={() => {
                      resetDevScenarios();
                      toast.success("Escenarios restaurados a OK");
                    }}
                    className="flex-1 py-1.5 rounded bg-slate-700 hover:bg-slate-600 text-white font-semibold"
                  >
                    Todo a OK
                  </button>
                  <button
                    type="button"
                    onClick={handleResetDb}
                    className="flex-1 py-1.5 rounded bg-amber-600 hover:bg-amber-500 text-white font-semibold"
                  >
                    Reset DB Mock
                  </button>
                </div>
              </div>
            )}

            {activeTab === "requests" && (
              <div className="space-y-2">
                <div className="flex items-center justify-between">
                  <span className="text-slate-400">
                    Últimas {logs.length} interceptadas localmente
                  </span>
                  <button
                    type="button"
                    onClick={clearMockRequestLogs}
                    className="text-amber-300 hover:underline font-semibold"
                  >
                    Limpiar
                  </button>
                </div>
                {logs.length === 0 ? (
                  <p className="text-slate-500 text-center py-6">
                    Aún no hay requests interceptadas.
                  </p>
                ) : (
                  <div className="space-y-1.5">
                    {logs.map((entry) => (
                      <div
                        key={entry.id}
                        className="rounded bg-slate-800 border border-slate-700 p-2 space-y-0.5"
                      >
                        <div className="flex items-center justify-between gap-2">
                          <span className="font-mono font-bold text-amber-300">
                            {entry.method}
                          </span>
                          <span
                            className={`px-1.5 py-0.5 rounded font-mono text-[10px] font-bold ${
                              entry.status >= 400
                                ? "bg-rose-500/20 text-rose-300"
                                : "bg-emerald-500/20 text-emerald-300"
                            }`}
                          >
                            {entry.status} · {entry.source}
                          </span>
                          <span className="text-[10px] text-slate-400 ml-auto">
                            {entry.timestamp}
                          </span>
                        </div>
                        <div className="text-[11px] text-slate-200 font-medium">
                          {entry.summary}
                        </div>
                        <div className="text-[10px] text-slate-400 font-mono truncate">
                          {entry.url}
                        </div>
                      </div>
                    ))}
                  </div>
                )}
              </div>
            )}
          </div>

          {/* Footer */}
          <div className="px-3 py-2 bg-slate-950 border-t border-slate-800 flex items-center justify-between">
            <span className="text-[10px] text-slate-400">
              Impresora virtual Zebra activa
            </span>
            <button
              type="button"
              onClick={() => handleToggleDevMode(false)}
              className="text-[11px] text-rose-400 hover:text-rose-300 font-semibold"
            >
              Desactivar Dev Mode
            </button>
          </div>
        </div>
      )}

      {/* Floating Toggle Pill */}
      <button
        type="button"
        onClick={() => setOpen((prev) => !prev)}
        className="flex items-center gap-2 px-3.5 py-2 rounded-full bg-amber-400 hover:bg-amber-300 text-slate-950 font-extrabold text-xs shadow-xl border-2 border-slate-900 transition"
      >
        <span className="w-2.5 h-2.5 rounded-full bg-emerald-700 animate-pulse" />
        <span>DEV MODE ON</span>
        <span className="px-1.5 py-0.5 rounded-full bg-slate-950/15 text-[10px]">
          {logs.length} mock req
        </span>
      </button>
    </div>
  );
}

function ScenarioSelect({ label, value, onChange, options }) {
  return (
    <div className="flex items-center justify-between gap-2">
      <label className="text-slate-300 font-medium">{label}</label>
      <select
        value={value}
        onChange={(e) => onChange(e.target.value)}
        className="w-48 rounded bg-slate-800 border border-slate-600 px-2 py-1 text-xs text-white focus:border-amber-400 focus:outline-none"
      >
        {options.map((opt) => (
          <option key={opt.value} value={opt.value}>
            {opt.label}
          </option>
        ))}
      </select>
    </div>
  );
}
