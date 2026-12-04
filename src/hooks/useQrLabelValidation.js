import { useCallback, useState } from "react";
import { fetchQrThermoLabel } from "../utils/qrThermoLabel";

const INITIAL_MODAL_STATE = {
  open: false,
  allOk: false,
  serialNo: "",
  rows: [],
  errorMessage: "",
};

// Convierte el string aplanado "CAMPO1,VALOR1,CAMPO2,VALOR2,..." en pares
// ordenados campo→valor.
export function parseQrPairs(flatUpperString) {
  const tokens = flatUpperString.split(",");
  const pairs = [];
  for (let i = 0; i + 1 < tokens.length; i += 2) {
    pairs.push([tokens[i], tokens[i + 1]]);
  }
  return pairs;
}

/**
 * Re-escaneo de etiqueta QR impresa: compara campo por campo el contenido físico
 * contra el endpoint actual de genealogía y gestiona el estado del modal.
 */
export function useQrLabelValidation({ onLog } = {}) {
  const [qrValidationModal, setQrValidationModal] = useState(INITIAL_MODAL_STATE);

  const handleValidateQrLabel = useCallback(
    async (scannedLabelRaw) => {
      const scannedUpper = scannedLabelRaw.trim().toUpperCase();
      const scannedPairs = parseQrPairs(scannedUpper);
      const scannedMap = new Map(scannedPairs);
      const serialNo = scannedMap.get("CDUASSEMBLYSN") || null;

      if (!serialNo) {
        setQrValidationModal({
          open: true,
          allOk: false,
          serialNo: "",
          rows: [],
          errorMessage:
            "No se pudo identificar el serial del CDU en el QR escaneado.",
        });
        onLog?.("Validación de QR impreso RECHAZADA: formato no reconocido.");
        return;
      }

      try {
        const expectedLabel = (await fetchQrThermoLabel(serialNo)).toUpperCase();
        const expectedPairs = parseQrPairs(expectedLabel);

        const seenFields = new Set();
        const rows = expectedPairs.map(([field, expected]) => {
          seenFields.add(field);
          const scanned = scannedMap.has(field)
            ? scannedMap.get(field)
            : "(falta)";
          return { field, expected, scanned, ok: scanned === expected };
        });
        scannedMap.forEach((scanned, field) => {
          if (seenFields.has(field)) return;
          rows.push({ field, expected: "(falta)", scanned, ok: false });
        });

        const allOk = rows.every((row) => row.ok);
        setQrValidationModal({
          open: true,
          allOk,
          serialNo,
          rows,
          errorMessage: "",
        });
        onLog?.(
          allOk
            ? "QR impreso validado correctamente contra la genealogía actual: " +
                serialNo
            : "QR impreso NO coincide con la genealogía actual: " + serialNo
        );
      } catch (error) {
        setQrValidationModal({
          open: true,
          allOk: false,
          serialNo,
          rows: [],
          errorMessage:
            "No se pudo validar el QR: error consultando la genealogía.",
        });
        onLog?.(
          "Error validando QR impreso (" + serialNo + "): " + error.message
        );
      }
    },
    [onLog]
  );

  return {
    qrValidationModal,
    setQrValidationModal,
    handleValidateQrLabel,
  };
}
