// Interceptor de red para Modo Developer.
// Intercepta todas las llamadas de Axios (instancias en config/api.js y axios global),
// llamadas nativas de window.fetch hacia las APIs productivas, y emula Zebra BrowserPrint
// cuando no hay impresora física conectada.
// Con el Modo Developer activo, NINGUNA petición sale a los servidores de productivo.

import axios, { AxiosError, AxiosHeaders } from "axios";
import toast from "react-hot-toast";
import {
  ORDERS_API_BASE_URL,
  PALETIZATION_API_BASE_URL,
  SAP_SERIES_API_BASE_URL,
  TEST_RESULTS_API_BASE_URL,
  QR_THERMO_API_BASE_URL,
  ordersApi,
  paletizationApi,
  testResultsApi,
  qrThermoApi,
} from "../config/api";
import {
  getDevScenarios,
  isDevModeEnabled,
  recordMockRequest,
} from "./devModeConfig";
import {
  addMockGenealogyComponent,
  buildMockQrGenealogy,
  createOrGetMockPallet,
  dismountMockComponent,
  getMockGenealogyCount,
  getMockGenealogyList,
  getMockLogs,
  getMockMaterialMetadata,
  getMockOrders,
  getMockPalletComponents,
  getMockPalletSeries,
  getMockReport,
  getMockTestResult,
  mountMockComponent,
  notifyMockSap,
  reprocessMockPallet,
  setLastPrintedZpl,
} from "./mockDatabase";

const API_BASE_URLS = [
  ORDERS_API_BASE_URL,
  PALETIZATION_API_BASE_URL,
  SAP_SERIES_API_BASE_URL,
  TEST_RESULTS_API_BASE_URL,
  QR_THERMO_API_BASE_URL,
  "http://35.174.106.95/api",
];

let installed = false;
let lastPartNumberHint = "515380130";

function delay(ms) {
  if (!ms || ms <= 0) return Promise.resolve();
  return new Promise((resolve) => setTimeout(resolve, ms));
}

function parseJsonSafe(raw) {
  if (raw == null) return null;
  if (typeof raw === "object") return raw;
  try {
    return JSON.parse(raw);
  } catch {
    return raw;
  }
}

function buildFullUrl(config) {
  const base = config.baseURL ? config.baseURL.replace(/\/+$/, "") : "";
  const url = config.url || "";
  if (/^https?:\/\//i.test(url)) return url;
  const path = url.startsWith("/") ? url : `/${url}`;
  return `${base}${path}`;
}

function parseUrlAndParams(fullUrl, extraParams = null) {
  let parsed;
  try {
    parsed = new URL(fullUrl);
  } catch {
    parsed = new URL(fullUrl, "http://mock.local");
  }
  const params = {};
  parsed.searchParams.forEach((value, key) => {
    params[key] = value;
  });
  if (extraParams && typeof extraParams === "object") {
    Object.entries(extraParams).forEach(([k, v]) => {
      if (v !== undefined && v !== null) params[k] = String(v);
    });
  }
  // Normalizar pathname removiendo prefijo /api/v1 si existe
  const cleanPath = parsed.pathname.replace(/^\/api\/v1/, "") || "/";
  return { pathname: cleanPath, rawPathname: parsed.pathname, params };
}

function isProductionApiUrl(urlString) {
  if (!urlString) return false;
  return API_BASE_URLS.some((base) => base && urlString.startsWith(base));
}

function resolveMockRoute({ method, fullUrl, extraParams, body }) {
  const upperMethod = String(method || "GET").toUpperCase();
  const { pathname, params } = parseUrlAndParams(fullUrl, extraParams);
  const scenarios = getDevScenarios();

  // ── 1. Orders API ──
  if (upperMethod === "GET" && pathname === "/orders") {
    return { status: 200, data: getMockOrders(), summary: "Órdenes SAP (mock)" };
  }

  if (upperMethod === "GET" && pathname === "/material-metadata") {
    const idMaterial = params.id_material || lastPartNumberHint;
    if (idMaterial) lastPartNumberHint = String(idMaterial).slice(-9);
    return {
      status: 200,
      data: getMockMaterialMetadata(idMaterial),
      summary: `Metadata material ${idMaterial}`,
    };
  }

  // ── 2. SAP Series API ──
  if (
    upperMethod === "POST" &&
    pathname === "/paletization/pallets/sap/get_pallet_series/"
  ) {
    if (body?.matnr) lastPartNumberHint = String(body.matnr).slice(-9);
    return {
      status: 200,
      data: getMockPalletSeries(body?.aufnr, body?.matnr),
      summary: `Series SAP orden ${body?.aufnr || ""}`,
    };
  }

  // ── 3. Paletization API ──
  if (upperMethod === "POST" && pathname === "/paletization/pallets/") {
    if (body?.product) lastPartNumberHint = String(body.product).slice(-9);
    const res = createOrGetMockPallet(body);
    return {
      status: res.status,
      data: res.data,
      summary:
        res.status === 201
          ? `Pallet creado: ${res.data.identifier}`
          : `Pallet existente: ${res.data.identifier}`,
    };
  }

  const componentsMatch = pathname.match(
    /^\/paletization\/pallets\/([^/]+)\/components\/$/
  );
  if (upperMethod === "GET" && componentsMatch) {
    const palletId = decodeURIComponent(componentsMatch[1]);
    const list = getMockPalletComponents(palletId);
    return {
      status: 200,
      data: list,
      summary: `${list.length} componentes en ${palletId}`,
    };
  }

  const mountMatch = pathname.match(
    /^\/paletization\/pallets\/([^/]+)\/components\/add\/$/
  );
  if (upperMethod === "POST" && mountMatch) {
    const palletId = decodeURIComponent(mountMatch[1]);
    const res = mountMockComponent(palletId, body);
    return {
      status: res.status,
      data: res.data,
      summary:
        res.status === 201
          ? `Montado ${body?.condenser_unit_serial} en ${palletId}`
          : `Rechazado (${res.status}) en ${palletId}`,
    };
  }

  const dismountMatch = pathname.match(
    /^\/paletization\/pallets\/([^/]+)\/components\/([^/]+)\/dismount\/$/
  );
  if (upperMethod === "DELETE" && dismountMatch) {
    const palletId = decodeURIComponent(dismountMatch[1]);
    const compId = decodeURIComponent(dismountMatch[2]);
    const res = dismountMockComponent(palletId, compId);
    return {
      status: res.status,
      data: res.data,
      summary: `Desmontado #${compId} de ${palletId}`,
    };
  }

  if (
    upperMethod === "POST" &&
    pathname === "/paletization/pallets/sap/notifiy/"
  ) {
    const res = notifyMockSap(body, scenarios.sapNotify);
    return {
      status: res.status,
      data: res.data,
      summary:
        scenarios.sapNotify === "error"
          ? `SAP Notify ERROR (${body?.ICharg})`
          : `SAP Notify OK (${body?.ICharg})`,
    };
  }

  if (upperMethod === "POST" && pathname === "/paletization/reprocess/") {
    const res = reprocessMockPallet(body, scenarios.sapNotify);
    return {
      status: res.status,
      data: res.data,
      summary:
        scenarios.sapNotify === "error"
          ? `Reproceso ERROR (${body?.pallet})`
          : `Reproceso OK (${body?.pallet})`,
    };
  }

  if (upperMethod === "GET" && pathname === "/paletization/logs/") {
    const data = getMockLogs({
      page: params.page || 1,
      pageSize: params.page_size || 10,
      workstation: params.workstation,
      sapSuccess: params.sap_success,
    });
    return {
      status: 200,
      data,
      summary: `Logs página ${params.page || 1} (${data.count} total)`,
    };
  }

  if (upperMethod === "GET" && pathname === "/paletization/thermo/report/") {
    const data = getMockReport({
      dateFrom: params.date_from,
      dateTo: params.date_to,
      pallet: params.pallet,
      serial: params.serial,
    });
    return {
      status: 200,
      data,
      summary: `Reporte (${data.results.length} registros)`,
    };
  }

  if (pathname === "/genealogy/component/") {
    if (upperMethod === "POST") {
      const res = addMockGenealogyComponent(body);
      return { status: res.status, data: res.data, summary: "Join genealogy" };
    }
    if (upperMethod === "GET") {
      if (params.mode === "count") {
        return {
          status: 200,
          data: getMockGenealogyCount(params.order),
          summary: `Genealogy count (${params.order})`,
        };
      }
      if (params.mode === "list") {
        return {
          status: 200,
          data: getMockGenealogyList(params.order),
          summary: `Genealogy list (${params.order})`,
        };
      }
      return {
        status: 200,
        data: { condenser_unit_serial: params.condenser_unit_serial || "-" },
        summary: "Genealogy lookup",
      };
    }
  }

  // ── 4. Test Results API ──
  if (upperMethod === "GET" && pathname === "/test-result") {
    const barcode = params.barcode || "";
    if (barcode.length >= 9) {
      lastPartNumberHint = barcode.slice(0, 9);
    }
    const data = getMockTestResult("plis", barcode, scenarios.plisResult);
    return {
      status: 200,
      data,
      summary: `PLIS-RESULT (${scenarios.plisResult.toUpperCase()})`,
    };
  }

  if (upperMethod === "GET" && pathname === "/test-result-daqsys") {
    const barcode = params.barcode || "";
    const data = getMockTestResult("daqsys", barcode, scenarios.daqsys);
    return {
      status: 200,
      data,
      summary: `DAQSYS (${scenarios.daqsys.toUpperCase()})`,
    };
  }

  if (upperMethod === "GET" && pathname === "/test-result-ecmfan") {
    const barcode = params.barcode || "";
    const data = getMockTestResult("ecmfan", barcode, scenarios.ecmfan);
    return {
      status: 200,
      data,
      summary: `ECMFAN Torque (${scenarios.ecmfan.toUpperCase()})`,
    };
  }

  if (upperMethod === "GET" && pathname === "/test-result-camera") {
    const serial = params.serial || "";
    const data = getMockTestResult(
      "thermoCamera",
      serial,
      scenarios.thermoCamera
    );
    return {
      status: 200,
      data,
      summary: `Thermo Camera (${scenarios.thermoCamera.toUpperCase()})`,
    };
  }

  // ── 5. QR Thermo API ──
  if (upperMethod === "POST" && pathname === "/paletization/thermo/get_qr/") {
    const serialNo = body?.serialNo || "26DEV001";
    const lines = buildMockQrGenealogy(
      serialNo,
      scenarios.genealogy,
      lastPartNumberHint
    );
    return {
      status: 200,
      data: lines,
      summary: `QR Thermo ${serialNo} (${scenarios.genealogy})`,
    };
  }

  // ── Cualquier otra ruta queda bloqueada para garantizar 0 requests a productivo ──
  return {
    status: 404,
    data: {
      msg: `[Dev Mode] Endpoint no simulado bloqueado: ${upperMethod} ${pathname}`,
    },
    summary: `Bloqueado (sin mock): ${pathname}`,
  };
}

function createAxiosMockAdapter(defaultAdapter) {
  return async function devModeAxiosAdapter(config) {
    if (!isDevModeEnabled()) {
      return defaultAdapter(config);
    }

    const fullUrl = buildFullUrl(config);
    const body = parseJsonSafe(config.data);
    const { latencyMs } = getDevScenarios();

    await delay(latencyMs);

    const result = resolveMockRoute({
      method: config.method,
      fullUrl,
      extraParams: config.params,
      body,
    });

    recordMockRequest({
      method: config.method,
      url: fullUrl,
      status: result.status,
      source: "axios",
      summary: result.summary,
    });

    const response = {
      data: result.data,
      status: result.status,
      statusText: result.status >= 400 ? "Mock Error" : "OK",
      headers: new AxiosHeaders({
        "content-type": "application/json",
        "x-dev-mock": "true",
      }),
      config,
      request: { mock: true },
    };

    const validateStatus =
      typeof config.validateStatus === "function"
        ? config.validateStatus
        : (status) => status >= 200 && status < 300;

    if (!validateStatus(response.status)) {
      throw new AxiosError(
        `Request failed with status code ${response.status}`,
        response.status >= 500
          ? AxiosError.ERR_BAD_RESPONSE
          : AxiosError.ERR_BAD_REQUEST,
        config,
        response.request,
        response
      );
    }

    return response;
  };
}

function installFetchInterceptor() {
  if (typeof window === "undefined" || typeof window.fetch !== "function") {
    return;
  }
  const originalFetch = window.fetch.bind(window);

  window.fetch = async function devModeFetch(input, init = {}) {
    const urlString =
      typeof input === "string"
        ? input
        : input instanceof URL
        ? input.toString()
        : input?.url || "";

    if (!isDevModeEnabled() || !isProductionApiUrl(urlString)) {
      return originalFetch(input, init);
    }

    const method = init.method || (typeof input === "object" && input?.method) || "GET";
    const body = parseJsonSafe(init.body);
    const { latencyMs } = getDevScenarios();

    await delay(latencyMs);

    const result = resolveMockRoute({
      method,
      fullUrl: urlString,
      extraParams: null,
      body,
    });

    recordMockRequest({
      method,
      url: urlString,
      status: result.status,
      source: "fetch",
      summary: result.summary,
    });

    return new Response(
      result.data === null ? null : JSON.stringify(result.data),
      {
        status: result.status,
        headers: {
          "Content-Type": "application/json",
          "X-Dev-Mock": "true",
        },
      }
    );
  };
}

function installVirtualBrowserPrint() {
  if (typeof window === "undefined" || !isDevModeEnabled()) return;
  if (window.BrowserPrint?.getLocalDevices) return;

  const virtualPrinter = {
    name: "Zebra ZT411 (Virtual - Dev Mode)",
    uid: "dev-virtual-zebra-01",
    deviceType: "printer",
    send(zplData, onSuccess) {
      setLastPrintedZpl(zplData);
      recordMockRequest({
        method: "PRINT",
        url: "BrowserPrint://Zebra-Virtual",
        status: 200,
        source: "zebra",
        summary: `Etiqueta ZPL enviada (${String(zplData || "").length} bytes)`,
      });
      console.info("[Dev Mode] ZPL enviado a impresora virtual:\n", zplData);
      toast.success("Etiqueta QR Thermo enviada a impresora virtual (ver consola / Dev Panel)");
      onSuccess?.("OK");
    },
    getConfiguration(onSuccess) {
      onSuccess?.({ mock: true, name: "Zebra ZT411 (Virtual - Dev Mode)" });
    },
  };

  window.BrowserPrint = {
    getLocalDevices(onSuccess) {
      onSuccess?.({ printer: [virtualPrinter] });
    },
    getDefaultDevice(_type, onSuccess) {
      onSuccess?.(virtualPrinter);
    },
    getApplicationConfiguration(onSuccess) {
      onSuccess?.({ mock: true, version: "DevMode-1.0" });
    },
  };
}

export function installDevModeInterceptors() {
  if (installed) return;
  installed = true;

  const defaultAdapter = axios.getAdapter(axios.defaults.adapter);
  const mockAdapter = createAxiosMockAdapter(defaultAdapter);

  [ordersApi, paletizationApi, testResultsApi, qrThermoApi].forEach(
    (instance) => {
      instance.defaults.adapter = mockAdapter;
    }
  );

  // Salvaguarda para llamadas directas a `axios` (ej. authSlice)
  axios.defaults.adapter = mockAdapter;

  installFetchInterceptor();
  installVirtualBrowserPrint();

  if (isDevModeEnabled()) {
    console.info(
      "%c[MODO DEVELOPER ACTIVO]%c Todas las peticiones a APIs productivas están interceptadas localmente.",
      "background:#f59e0b;color:#111827;font-weight:bold;padding:2px 6px;border-radius:3px;",
      "color:#f59e0b;font-weight:600;"
    );
  }
}
