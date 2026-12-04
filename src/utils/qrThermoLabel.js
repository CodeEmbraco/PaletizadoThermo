import { qrThermoApi, QR_THERMO_API_BASE_URL } from "../config/api";

export const GET_QR_URL = `${QR_THERMO_API_BASE_URL}/paletization/thermo/get_qr/`;

// Reproduce exactamente la transformación aplicada al imprimir la etiqueta QR
// Thermo (ver printerComponent.jsx, handlePrintQRThermo), para poder
// reconstruirla y compararla contra un QR ya impreso.
export function buildQrThermoLabel(rawGenealogy) {
  const filtered = rawGenealogy.filter((item) => !item.startsWith("Order:"));
  return JSON.stringify(filtered)
    .replace(/[[\]]/g, "")
    .replace(/"/g, " ")
    .replace(/:/g, ",")
    .replace(/\.{3}L/g, "")
    .replace(/\s+/g, "");
}

export async function fetchQrThermoLabel(serialNo) {
  const response = await qrThermoApi.post("/paletization/thermo/get_qr/", {
    serialNo,
  });
  return buildQrThermoLabel(response.data);
}
