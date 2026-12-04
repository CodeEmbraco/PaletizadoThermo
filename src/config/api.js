import axios from "axios";

const DEFAULT_TIMEOUT_MS = 30000;

export const WORKSTATION = import.meta.env.VITE_WORKSTATION || "MXSG002";

export const ORDERS_API_BASE_URL = (
  import.meta.env.VITE_ORDERS_API_URL || "http://10.13.225.20:8001/api/v1"
).replace(/\/+$/, "");

export const PALETIZATION_API_BASE_URL = (
  import.meta.env.VITE_PALETIZATION_API_URL || "http://10.13.225.20:8002/api/v1"
).replace(/\/+$/, "");

export const SAP_SERIES_API_BASE_URL = (
  import.meta.env.VITE_SAP_SERIES_API_URL || "http://10.13.225.20:9003/api/v1"
).replace(/\/+$/, "");

export const TEST_RESULTS_API_BASE_URL = (
  import.meta.env.VITE_TEST_RESULTS_API_URL ||
  "http://em10vs0010.embraco.com:8001/api/v1"
).replace(/\/+$/, "");

export const QR_THERMO_API_BASE_URL = (
  import.meta.env.VITE_QR_THERMO_API_URL ||
  "http://em10vs0010.embraco.com:8002/api/v1"
).replace(/\/+$/, "");

export const ordersApi = axios.create({
  baseURL: ORDERS_API_BASE_URL,
  timeout: DEFAULT_TIMEOUT_MS,
});

export const paletizationApi = axios.create({
  baseURL: PALETIZATION_API_BASE_URL,
  timeout: DEFAULT_TIMEOUT_MS,
});

export const testResultsApi = axios.create({
  baseURL: TEST_RESULTS_API_BASE_URL,
  timeout: DEFAULT_TIMEOUT_MS,
});

export const qrThermoApi = axios.create({
  baseURL: QR_THERMO_API_BASE_URL,
  timeout: DEFAULT_TIMEOUT_MS,
});
