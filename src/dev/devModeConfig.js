// Configuración y control de estado del Modo Developer.
// En builds de producción normales (sin VITE_DEV_MODE=true), el modo developer
// queda completamente bloqueado para evitar activación accidental en piso.

const STORAGE_KEY = "thermo.devMode";
const SCENARIOS_STORAGE_KEY = "thermo.devMode.scenarios";

export const DEFAULT_DEV_SCENARIOS = {
  plisResult: "ok", // "ok" | "fail" | "missing"
  daqsys: "ok", // "ok" | "fail" | "missing"
  ecmfan: "ok", // "ok" | "fail"
  thermoCamera: "ok", // "ok" | "fail"
  genealogy: "ok", // "ok" | "length_error" | "missing_component" | "duplicate_sn"
  sapNotify: "ok", // "ok" | "error"
  latencyMs: 150, // 0 | 150 | 600 | 1500
};

const listeners = new Set();
const requestLogListeners = new Set();
let requestLogs = [];
let nextLogId = 1;

export function isDevModeAllowed() {
  return Boolean(import.meta.env.DEV || import.meta.env.VITE_DEV_MODE === "true");
}

function syncQueryParamOverride() {
  if (typeof window === "undefined" || !isDevModeAllowed()) return;
  try {
    const params = new URLSearchParams(window.location.search);
    const devParam = params.get("dev");
    if (devParam === "1" || devParam === "true") {
      localStorage.setItem(STORAGE_KEY, "true");
    } else if (devParam === "0" || devParam === "false") {
      localStorage.setItem(STORAGE_KEY, "false");
    }
  } catch {
    // Ignorar errores de acceso a URL/localStorage
  }
}

syncQueryParamOverride();

export function isDevModeEnabled() {
  if (!isDevModeAllowed()) return false;
  try {
    const stored = localStorage.getItem(STORAGE_KEY);
    if (stored === "true") return true;
    if (stored === "false") return false;
  } catch {
    // Fallback a variable de entorno
  }
  return import.meta.env.VITE_DEV_MODE === "true";
}

export function setDevModeEnabled(enabled) {
  if (!isDevModeAllowed()) return;
  try {
    localStorage.setItem(STORAGE_KEY, enabled ? "true" : "false");
  } catch {
    // Ignorar errores de storage
  }
  listeners.forEach((cb) => cb());
}

export function getDevScenarios() {
  try {
    const raw = localStorage.getItem(SCENARIOS_STORAGE_KEY);
    if (!raw) return { ...DEFAULT_DEV_SCENARIOS };
    return { ...DEFAULT_DEV_SCENARIOS, ...JSON.parse(raw) };
  } catch {
    return { ...DEFAULT_DEV_SCENARIOS };
  }
}

export function updateDevScenarios(patch) {
  const next = { ...getDevScenarios(), ...patch };
  try {
    localStorage.setItem(SCENARIOS_STORAGE_KEY, JSON.stringify(next));
  } catch {
    // Ignorar errores de storage
  }
  listeners.forEach((cb) => cb());
  return next;
}

export function resetDevScenarios() {
  try {
    localStorage.removeItem(SCENARIOS_STORAGE_KEY);
  } catch {
    // Ignorar errores de storage
  }
  listeners.forEach((cb) => cb());
  return { ...DEFAULT_DEV_SCENARIOS };
}

export function subscribeDevConfig(callback) {
  listeners.add(callback);
  return () => listeners.delete(callback);
}

export function recordMockRequest({ method, url, status, source, summary }) {
  const entry = {
    id: nextLogId++,
    timestamp: new Date().toLocaleTimeString("es-MX", { hour12: false }),
    method: String(method || "GET").toUpperCase(),
    url: String(url || ""),
    status: status ?? 200,
    source: source || "axios",
    summary: summary || "",
  };
  requestLogs = [entry, ...requestLogs].slice(0, 60);
  requestLogListeners.forEach((cb) => cb(requestLogs));
}

export function getMockRequestLogs() {
  return requestLogs;
}

export function clearMockRequestLogs() {
  requestLogs = [];
  requestLogListeners.forEach((cb) => cb(requestLogs));
}

export function subscribeMockRequestLogs(callback) {
  requestLogListeners.add(callback);
  return () => requestLogListeners.delete(callback);
}
