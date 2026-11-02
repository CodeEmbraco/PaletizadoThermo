import axios from "axios";

const REPORT_URL =
  "http://10.13.225.20:8002/api/v1/paletization/thermo/report/";

const REPORT_HEADERS = [
  "Palet",
  "Serial Unidad Condensadora",
  "Fecha",
  "Hora",
  "Result ID",
  "Fecha Inicio",
  "Fecha Fin",
  "Barcode",
  "Unit ID",
  "Device ID",
  "Status",
];

// Consulta el reporte de paletizado + prueba eléctrica (PLIS) en la API 8002.
// Lanza un Error con el mensaje del backend si la respuesta no es 200.
export async function fetchPaletizationReport(filters) {
  const params = { workstation: "MXSG002" };
  if (filters.dateFrom) params.date_from = filters.dateFrom;
  if (filters.dateTo) params.date_to = filters.dateTo;
  if (filters.pallet) params.pallet = filters.pallet.trim();
  if (filters.serial) params.serial = filters.serial.trim();

  try {
    const response = await axios.get(REPORT_URL, { params });
    return response.data;
  } catch (error) {
    const msg =
      error?.response?.data?.msg || "No fue posible generar el reporte";
    throw new Error(msg);
  }
}

// PLIS devuelve "2026-10-21T07:58:02(.123)"; en el archivo va "2026-10-21 07:58:02".
function formatTestDatetime(value) {
  return value ? String(value).replace("T", " ").slice(0, 19) : "";
}

function toRows(results) {
  return results.map((item) => {
    const test = item.test;
    return [
      item.pallet,
      item.condenser_unit_serial,
      item.paletization_date,
      item.paletization_time,
      test?.result_id ?? "",
      formatTestDatetime(test?.start_time),
      formatTestDatetime(test?.end_time),
      test?.barcode ?? "",
      test?.unit_id ?? "",
      test?.device_id ?? "",
      test?.status ?? "NO TEST",
    ];
  });
}

function buildFileName(extension) {
  const now = new Date();
  const pad = (n) => String(n).padStart(2, "0");
  const stamp = `${now.getFullYear()}${pad(now.getMonth() + 1)}${pad(
    now.getDate()
  )}_${pad(now.getHours())}${pad(now.getMinutes())}`;
  return `reporte_paletizado_prueba_electrica_${stamp}.${extension}`;
}

function downloadBlob(blob, fileName) {
  const url = URL.createObjectURL(blob);
  const link = document.createElement("a");
  link.href = url;
  link.download = fileName;
  document.body.appendChild(link);
  link.click();
  link.remove();
  URL.revokeObjectURL(url);
}

function escapeCsv(value) {
  const text = String(value ?? "");
  return /[",\n\r]/.test(text) ? `"${text.replace(/"/g, '""')}"` : text;
}

export function downloadReportCsv(results) {
  const lines = [REPORT_HEADERS, ...toRows(results)].map((row) =>
    row.map(escapeCsv).join(",")
  );
  // BOM para que Excel respete los acentos de los encabezados.
  const blob = new Blob(["﻿" + lines.join("\r\n")], {
    type: "text/csv;charset=utf-8",
  });
  downloadBlob(blob, buildFileName("csv"));
}

export async function downloadReportXlsx(results) {
  // Carga diferida: la librería solo se descarga cuando se pide un Excel.
  const XLSX = await import("xlsx");
  const sheet = XLSX.utils.aoa_to_sheet([REPORT_HEADERS, ...toRows(results)]);
  sheet["!cols"] = REPORT_HEADERS.map((header) => ({
    wch: Math.max(header.length, 20),
  }));
  const book = XLSX.utils.book_new();
  XLSX.utils.book_append_sheet(book, sheet, "Reporte");
  XLSX.writeFile(book, buildFileName("xlsx"));
}
