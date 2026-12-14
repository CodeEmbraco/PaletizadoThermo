// Los seriales se comparan siempre normalizados: el lector puede intercalar
// espacios y el backend los devuelve tal como se guardaron. Sin esto, dos
// escrituras del mismo serial que difieran en un espacio pasarían como
// distintas y se montarían dos veces.
export const normalizeSerial = (serial) =>
  String(serial ?? "").replace(/\s+/g, "").toUpperCase();

// use-scan-detection deja el literal "Enter"/"Escape" pegado al inicio
// del siguiente escaneo si dos escaneos caen a menos de 100ms uno del
// otro (residuo de su buffer interno tras el carácter de fin anterior).
export const cleanScannedCode = (rawCode) =>
  String(rawCode ?? "")
    .replace(/Shift/g, "")
    .replace(/^(Enter|Escape)/, "");

// Comparar el material COMPLETO, no solo un prefijo: dos materiales que
// comparten los primeros dígitos pero difieren en los últimos (ej. ...130
// vs ...100) deben rechazarse. Si el material trae punto/elipsis se usa
// todo lo anterior al separador.
export const extractExpectedMaterialPrefix = (condenserMaterial) => {
  const cleaned = String(condenserMaterial ?? "").replace(/^0+/, "");
  const dotIdx = cleaned.search(/[.…]/);
  return {
    cleaned,
    expectedPrefix: dotIdx > 0 ? cleaned.slice(0, dotIdx) : cleaned,
  };
};

export const hasValidPallet = (palletSelected) =>
  Boolean(
    palletSelected?.identifier &&
      palletSelected.identifier !== "undefined" &&
      String(palletSelected.identifier).trim() !== ""
  );

export function formatTimestampToDDMMYYYYHHMMSS(timestamp) {
  const date = new Date(timestamp);

  const day = String(date.getDate()).padStart(2, "0");
  const month = String(date.getMonth() + 1).padStart(2, "0");
  const year = date.getFullYear();

  const hours = String(date.getHours()).padStart(2, "0");
  const minutes = String(date.getMinutes()).padStart(2, "0");
  const seconds = String(date.getSeconds()).padStart(2, "0");

  return `${day}/${month}/${year} ${hours}:${minutes}:${seconds}`;
}

export const stepperStylesOverride = {
  LabelTitle: () => ({ marginLeft: "8px", fontSize: 15 }),
  ActiveLabelTitle: () => ({
    marginLeft: "0px",
    fontSize: 15,
  }),
  LabelDescription: () => ({
    marginLeft: "8px",
    fontSize: 13,
  }),
  ActiveLabelDescription: () => ({
    marginLeft: "0px",
    fontSize: 13,
  }),
  LineSeparator: () => ({ borderRight: "2px solid #dfdff2" }),
  InactiveLineSeparator: () => ({
    borderRight: "2px solid #dfdff2",
  }),
  Bubble: (step) => ({
    width: "40px",
    height: "40px",
    backgroundColor: step.status === "skipped" ? "red" : "#15B053",
    color: "#fff",
  }),
  ActiveBubble: (step) => ({
    width: "40px",
    height: "40px",
    backgroundColor: step.status === "skipped" ? "red" : "#15B053",
    color: "#fff",
    background: "#15B053",
    border:
      step.status === "skipped" ? "7px solid #ee9090" : "7px solid #A1DFBA",
  }),
  InActiveBubble: () => ({
    width: "40px",
    height: "40px",
    backgroundColor: "#F0F1F3",
    color: "#000000",
  }),
};
