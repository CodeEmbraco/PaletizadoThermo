// Revision Label de la etiqueta QR Thermo. Cada part number tiene una letra
// por default; el operador puede sobrescribirla desde Configuración ante
// cambios de ingeniería temporales. Las letras manuales se guardan por part
// number en localStorage para que sobrevivan recargas.
const OVERRIDES_KEY = "thermo.revisionLabelOverrides";

export const REVISION_LETTERS = "ABCDEFGHIJKLMNOPQRSTUVWXYZ".split("");

export const DEFAULT_REVISION_LABELS = {
  515380130: "A",
  515380100: "E",
};

export const getDefaultRevisionLabel = (partNumber) =>
  DEFAULT_REVISION_LABELS[partNumber] ?? "";

export const getRevisionOverrides = () => {
  try {
    return JSON.parse(localStorage.getItem(OVERRIDES_KEY)) ?? {};
  } catch {
    return {};
  }
};

export const saveRevisionOverrides = (overrides) => {
  try {
    localStorage.setItem(OVERRIDES_KEY, JSON.stringify(overrides));
  } catch (err) {
    console.log(err);
  }
};

// Letra a imprimir: la manual si está habilitada, si no la default.
export const getRevisionLabel = (partNumber) =>
  getRevisionOverrides()[partNumber] || getDefaultRevisionLabel(partNumber);
