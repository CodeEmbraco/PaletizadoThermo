import { makeStyles } from "@material-ui/core/styles";
import {
  Add,
  Box1,
  Category,
  Grid8,
  HashtagSquare,
  Health,
  Notepad2,
} from "iconsax-react";
import { useState, useEffect } from "react";
import BrowserPrintComponent from "../printerComponent";

import Stepper from "@keyvaluesystems/react-vertical-stepper";
import { Barcode } from "iconsax-react";

import useScanDetection from "use-scan-detection";

import { useRef } from "react";
import { useDispatch, useSelector } from "react-redux";
import ReactToPrint from "react-to-print";
import LabelPrinting from "../partials/genealogy/LabelPrinting";

import {
  getMetadataFromOrder,
  metadataOrderSelected,
  palletAmount,
  selectOrderSelected,
  setPalletAmount,
  differentOrderSelected,
  setDifferentOrderSelected,
  getQRThermo,
  setQrGenealogy,
} from "../store/slice/orderSelectedSlice";

import ComponentsTable from "../partials/paletization/ComponentsTable";
import GenealogyChecklist from "../partials/paletization/GenealogyChecklist";
import {
  addEventToPaletizationLog,
  selectPaletizationLog,
} from "../store/slice/eventsLogSlice";
import {
  createPallet,
  mountComponent,
  processInSAP,
  selectComponents,
  selectLoadingProcessInSap,
  selectPallet,
  setComponents,
  setComponentsJoined,
  setPallet,
} from "../store/slice/palletsSlice";
import {
  getFanTorqueResult,
  getTestResults,
  selectGlobalStatus,
  selectServiceStatuses,
  selectTestResults,
  setGlobalStatus,
  setServiceStatuses,
  setTestResults,
} from "../store/slice/testResultSlice";

import ModalBlank from "../components/ModalBlank";
import { selectPaletizationReportOpen } from "../store/slice/reportsSlice";
import TestServiceSemaphore from "../components/TestServiceSemaphore";
import CompressorMismatchModal from "../components/CompressorMismatchModal";
import PalletProductMismatchModal from "../components/PalletProductMismatchModal";
import DuplicateSerialModal from "../components/DuplicateSerialModal";
import QrLabelValidationModal from "../components/QrLabelValidationModal";
import {
  notifyError,
  notifyPalletScanned,
  notifyPalletProductValidated,
  notifyProductScanned,
} from "../partials/paletization/Toasts";
import { fetchQrThermoLabel } from "../utils/qrThermoLabel";

const useStyles = makeStyles((theme) => ({
  root: {
    display: "flex",
    flexWrap: "wrap",
    "& button": {
      flexBasis: "20%",
      margin: "2%",
    },
  },
  container: {
    display: "flex",
    flexWrap: "wrap",
  },
  formControl: {
    marginTop: "5%",
    marginBottom: "7%",
    minWidth: 120,
  },
}));

// Los seriales se comparan siempre normalizados: el lector puede intercalar
// espacios y el backend los devuelve tal como se guardaron. Sin esto, dos
// escrituras del mismo serial que difieran en un espacio pasarían como
// distintas y se montarían dos veces.
const normalizeSerial = (serial) =>
  String(serial ?? "").replace(/\s+/g, "").toUpperCase();

// Margen para que las consultas encadenadas de un montaje (resultados de
// prueba, genealogía, torque y POST) terminen antes de liberar el candado.
const MOUNT_LOCK_TIMEOUT_MS = 30000;

function PaletizationView() {
  const testResultsList = useSelector(selectTestResults);
  const globalStatus = useSelector(selectGlobalStatus);
  const serviceStatuses = useSelector(selectServiceStatuses);
  const orderSelected = useSelector(selectOrderSelected);
  const overrideOrder = useSelector(differentOrderSelected);
  const metadata = useSelector(metadataOrderSelected);
  const palletamount = useSelector(palletAmount);
  const paletizationLog = useSelector(selectPaletizationLog);

  const effectiveOrder = overrideOrder ?? orderSelected?.aufnr;

  const [infoModalOpen, setInfoModalOpen] = useState(false);
  const [isEditingPalletAmount, setIsEditingPalletAmount] = useState(false);
  const [editablePalletAmount, setEditablePalletAmount] = useState(32);

  const [barcodePallet, setBarcodePallet] = useState("Escanea pallet");
  const [hasProcessed, setHasProcessed] = useState(false);
  const [barcodeProduct, setBarcodeProduct] = useState("Escanea producto");

  // ── Validación de material del componente escaneado vs orden ──
  const [mismatchOpen, setMismatchOpen] = useState(false);
  const [mismatchInfo, setMismatchInfo] = useState({
    expectedMaterial: "",
    scannedSerial: "",
    expectedPrefix: "",
    scannedPrefix: "",
  });

  // ── Doble escaneo: pallet → código de producto del pallet → componentes ──
  const [palletProductValidated, setPalletProductValidated] = useState(false);
  const [isPalletCreating, setIsPalletCreating] = useState(false);
  const [palletProductMismatchOpen, setPalletProductMismatchOpen] = useState(false);
  const [palletProductMismatchInfo, setPalletProductMismatchInfo] = useState({
    expectedProduct: "",
    scannedProduct: "",
  });

  // ── Serial duplicado: el mismo condensador escaneado dos veces en el pallet ──
  const [duplicateOpen, setDuplicateOpen] = useState(false);
  const [duplicateInfo, setDuplicateInfo] = useState({
    scannedSerial: "",
    position: 0,
    reason: "",
  });

  // ── Re-escaneo del QR ya impreso: detalle de la comparación contra el endpoint ──
  const [qrValidationModal, setQrValidationModal] = useState({
    open: false,
    allOk: false,
    serialNo: "",
    rows: [],
    errorMessage: "",
  });

  const labelRef = useRef();

  // Montaje pendiente de validación: se llena al validar el escaneo
  // y solo se ejecuta cuando la validación automática de genealogía da todo OK.
  const pendingMountRef = useRef(null);

  // Seriales ya enviados a montar cuya fila todavía no llega en componentsList.
  // componentsList viene del backend y se refresca de forma asíncrona, así que
  // entre el POST de montaje y el GET de componentes hay una ventana en la que
  // un re-escaneo no vería la pieza como montada. Este set cubre esa ventana.
  const inFlightSerialsRef = useRef(new Set());

  // Serial cuyo montaje se está procesando en este momento (desde el escaneo
  // hasta que el POST responde). Sirve de candado: mientras haya uno en curso
  // no se admite otro escaneo de componente.
  const mountingSerialRef = useRef(null);

  // Si la genealogía o el torque nunca responden, el candado quedaría puesto y
  // la estación no aceptaría más escaneos. El watchdog lo libera pasado el
  // tiempo límite para que el operador pueda reintentar.
  const mountLockTimerRef = useRef(null);

  const releaseMountLock = () => {
    mountingSerialRef.current = null;
    if (mountLockTimerRef.current) {
      clearTimeout(mountLockTimerRef.current);
      mountLockTimerRef.current = null;
    }
  };

  const takeMountLock = (serial) => {
    mountingSerialRef.current = serial;
    if (mountLockTimerRef.current) clearTimeout(mountLockTimerRef.current);
    mountLockTimerRef.current = setTimeout(() => {
      if (mountingSerialRef.current !== serial) return;
      mountingSerialRef.current = null;
      mountLockTimerRef.current = null;
      pendingMountRef.current = null;
      notifyError(
        "El componente " + serial + " no completó su validación. Escanéalo de nuevo."
      );
      dispatch(
        addEventToPaletizationLog({
          text:
            "Montaje LIBERADO por tiempo de espera (sin respuesta de validación): " + serial,
          timestamp: new Date().toISOString(),
        })
      );
    }, MOUNT_LOCK_TIMEOUT_MS);
  };

  useEffect(() => releaseMountLock, []);

  const dispatch = useDispatch();

  const [selectedItems, setSelectedItems] = useState([]);

  const palletSelected = useSelector(selectPallet);

  const componentsList = useSelector(selectComponents);

  const isLoading = useSelector(selectLoadingProcessInSap);

  const handleSelectedItems = (selectedItems) => {
    setSelectedItems([...selectedItems]);
  };

  useEffect(() => {
    if (palletamount) {
      setEditablePalletAmount(palletamount);
    }
  }, [palletamount]);

  // Cuando la lista del backend ya refleja un serial que teníamos "en vuelo",
  // se libera del set: a partir de ahí la propia componentsList lo detecta como
  // duplicado. Un desmontaje posterior lo quita de ambos lados y vuelve a ser
  // escaneable, que es el comportamiento correcto.
  useEffect(() => {
    if (inFlightSerialsRef.current.size === 0) return;
    componentsList.forEach((component) => {
      inFlightSerialsRef.current.delete(
        normalizeSerial(component?.condenser_unit_serial)
      );
    });
  }, [componentsList]);

  // Desbloquear escaneos cuando la API confirma el pallet (identifier cambia).
  // También resetea la validación de producto para el nuevo pallet.
  useEffect(() => {
    setHasProcessed(false);
    setPalletProductValidated(false);
    if (palletSelected?.identifier) {
      setIsPalletCreating(false);
      // Avisar si el pallet ya fue cerrado (sap_attempted = true)
      if (palletSelected.sap_attempted) {
        notifyError("Este pallet ya fue cerrado — no se pueden realizar nuevas acciones.");
        dispatch(
          addEventToPaletizationLog({
            text: "Pallet cerrado cargado: " + palletSelected.identifier + " — acciones bloqueadas.",
            timestamp: new Date().toISOString(),
          })
        );
      }
    }
  }, [palletSelected?.identifier]);

  // Derivados reactivos usados tanto en el handler como en el JSX
  const hasPallet =
    palletSelected?.identifier &&
    palletSelected.identifier !== "undefined" &&
    String(palletSelected.identifier).trim() !== "";
  const expectedProductCode = (orderSelected?.matnr?.slice(-9) ?? "").toUpperCase();

  // Cleanup al montar la vista: mismo comportamiento que "Nuevo".
  // Se ejecuta cada vez que el usuario navega a /paletization
  // (incluso al volver desde la vista de Logs).
  useEffect(() => {
    setBarcodePallet("Escanea pallet");
    setBarcodeProduct("Escanea producto");
    dispatch(setGlobalStatus(""));
    dispatch(setTestResults([]));
    dispatch(setServiceStatuses({ testResult: null, daqsys: null, ecmfan: null }));
    dispatch(setComponentsJoined(false));
    dispatch(setComponents([]));
    dispatch(setPallet({}));
    dispatch(setDifferentOrderSelected(null));
    dispatch(setQrGenealogy([]));
    pendingMountRef.current = null;
    inFlightSerialsRef.current.clear();
    releaseMountLock();
    setDuplicateOpen(false);
    setDuplicateInfo({ scannedSerial: "", position: 0, reason: "" });
    setHasProcessed(false);
    setPalletProductValidated(false);
    setIsPalletCreating(false);
    setPalletProductMismatchOpen(false);
    setPalletProductMismatchInfo({ expectedProduct: "", scannedProduct: "" });
    setMismatchOpen(false);
    setMismatchInfo({ expectedMaterial: "", scannedSerial: "", expectedPrefix: "", scannedPrefix: "" });
    dispatch(
      addEventToPaletizationLog({
        text: "Vista iniciada. Estado reiniciado.",
        timestamp: new Date().toISOString(),
      })
    );
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  // Convierte el string aplanado "CAMPO1,VALOR1,CAMPO2,VALOR2,..." en pares
  // ordenados campo→valor.
  const parseQrPairs = (flatUpperString) => {
    const tokens = flatUpperString.split(",");
    const pairs = [];
    for (let i = 0; i + 1 < tokens.length; i += 2) {
      pairs.push([tokens[i], tokens[i + 1]]);
    }
    return pairs;
  };

  // Re-escaneo de la etiqueta QR ya impresa: compara, campo por campo, el
  // contenido físico contra lo que trae el endpoint de genealogía en este
  // momento, y muestra el detalle completo en un modal. La pistola lee el QR
  // con mayúsculas/minúsculas inconsistentes (ej. "cOMPRESSORstg2pn",
  // "519700042f00p"), así que toda la comparación se hace en mayúsculas para
  // no confundir ruido del escáner con un error real.
  const handleValidateQrLabel = async (scannedLabelRaw) => {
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
      dispatch(
        addEventToPaletizationLog({
          text: "Validación de QR impreso RECHAZADA: formato no reconocido.",
          timestamp: new Date().toISOString(),
        })
      );
      return;
    }

    try {
      const expectedLabel = (await fetchQrThermoLabel(serialNo)).toUpperCase();
      const expectedPairs = parseQrPairs(expectedLabel);

      const seenFields = new Set();
      const rows = expectedPairs.map(([field, expected]) => {
        seenFields.add(field);
        const scanned = scannedMap.has(field) ? scannedMap.get(field) : "(falta)";
        return { field, expected, scanned, ok: scanned === expected };
      });
      scannedMap.forEach((scanned, field) => {
        if (seenFields.has(field)) return;
        rows.push({ field, expected: "(falta)", scanned, ok: false });
      });

      const allOk = rows.every((row) => row.ok);
      setQrValidationModal({ open: true, allOk, serialNo, rows, errorMessage: "" });
      dispatch(
        addEventToPaletizationLog({
          text: allOk
            ? "QR impreso validado correctamente contra la genealogía actual: " + serialNo
            : "QR impreso NO coincide con la genealogía actual: " + serialNo,
          timestamp: new Date().toISOString(),
        })
      );
    } catch (error) {
      setQrValidationModal({
        open: true,
        allOk: false,
        serialNo,
        rows: [],
        errorMessage: "No se pudo validar el QR: error consultando la genealogía.",
      });
      dispatch(
        addEventToPaletizationLog({
          text: "Error validando QR impreso (" + serialNo + "): " + error.message,
          timestamp: new Date().toISOString(),
        })
      );
    }
  };

  const handleScan = async (rawCode) => {
    // use-scan-detection deja el literal "Enter"/"Escape" pegado al inicio
    // del siguiente escaneo si dos escaneos caen a menos de 100ms uno del
    // otro (residuo de su buffer interno tras el carácter de fin anterior).
    const formattedCode = rawCode
      .replace(/Shift/g, "")
      .replace(/^(Enter|Escape)/, "");

    // El QR impreso de la etiqueta Thermo, al escanearlo, trae el token
    // "CDUAssemblySN" (la genealogía completa aplanada): si el operador
    // reescanea la etiqueta ya impresa, se valida contra el endpoint en vez
    // de tratarla como un escaneo de pallet/producto.
    if (formattedCode.toUpperCase().includes("CDUASSEMBLYSN")) {
      handleValidateQrLabel(formattedCode);
      return;
    }

    const upperCode = formattedCode.toUpperCase();

    if (!orderSelected?.matnr) {
      notifyError("Selecciona una orden antes de escanear.");
      return;
    }

    // Bloquear mientras la API confirma el pallet recién escaneado
    if (isPalletCreating) {
      notifyError("Esperando confirmación del pallet, intenta de nuevo en un momento.");
      return;
    }

    // ── Estado intermedio: pallet confirmado, producto del pallet sin validar ──
    // El siguiente escaneo corto se interpreta como el código de producto del pallet.
    if (hasPallet && !palletProductValidated) {
      if (palletSelected?.sap_attempted) {
        notifyError("Este pallet ya fue cerrado. Escanea un nuevo pallet.");
        return;
      }
      if (formattedCode.length >= 11) {
        notifyError("Escanea primero el código de producto del pallet antes de montar un componente");
        dispatch(
          addEventToPaletizationLog({
            text: "Intento de montar componente sin validar producto del pallet: " + upperCode,
            timestamp: new Date().toISOString(),
          })
        );
        return;
      }
      if (upperCode === expectedProductCode) {
        setPalletProductValidated(true);
        notifyPalletProductValidated(upperCode);
        dispatch(
          addEventToPaletizationLog({
            text: "Producto del pallet validado: " + upperCode,
            timestamp: new Date().toISOString(),
          })
        );
        return;
      }
      // Código no coincide con el producto de la orden
      setPalletProductMismatchInfo({
        expectedProduct: expectedProductCode,
        scannedProduct: upperCode,
      });
      setPalletProductMismatchOpen(true);
      dispatch(
        addEventToPaletizationLog({
          text:
            "Producto del pallet RECHAZADO. Esperado: " +
            expectedProductCode +
            " | Escaneado: " +
            upperCode,
          timestamp: new Date().toISOString(),
        })
      );
      return;
    }

    // ── Scan largo: componente ──
    if (formattedCode.length >= 11) {
      if (!hasPallet) {
        notifyError("Escanea primero el pallet antes de montar un componente");
        dispatch(
          addEventToPaletizationLog({
            text: "Intento de montar componente sin pallet escaneado: " + upperCode,
            timestamp: new Date().toISOString(),
          })
        );
        return;
      }

      // ── Pallet cerrado: bloquear montaje en este pallet ──
      if (palletSelected?.sap_attempted) {
        notifyError("Este pallet ya fue cerrado. Escanea un nuevo pallet.");
        return;
      }

      // Límite de cantidad de pallet.
      // Se cuentan también las piezas en vuelo y la que está en validación:
      // componentsList sólo refleja lo que el backend ya confirmó, así que
      // comparando únicamente contra ella se podían admitir escaneos de más
      // mientras los montajes anteriores seguían viajando.
      const enVuelo = inFlightSerialsRef.current.size + (pendingMountRef.current ? 1 : 0);
      const totalComprometido = componentsList.length + enVuelo;
      const numericPalletAmount = Number(palletamount);
      if (numericPalletAmount > 0 && totalComprometido >= numericPalletAmount) {
        notifyError("Cantidad de pallet ya está completada");
        dispatch(
          addEventToPaletizationLog({
            text:
              "Escaneo RECHAZADO — pallet completo (" +
              totalComprometido +
              "/" +
              numericPalletAmount +
              "): " +
              upperCode,
            timestamp: new Date().toISOString(),
          })
        );
        return;
      }

      const normalizedScan = normalizeSerial(upperCode);

      // ── Candado: un solo componente en proceso a la vez ──
      // Todo el flujo (test results, genealogía, torque, POST de montaje) es
      // asíncrono. Sin candado, dos escaneos seguidos corren en paralelo y el
      // segundo adelanta al primero antes de que ninguno haya quedado
      // registrado, que es como un mismo serial llegó a montarse dos veces.
      if (mountingSerialRef.current || pendingMountRef.current) {
        const enProceso =
          mountingSerialRef.current ||
          normalizeSerial(pendingMountRef.current?.data?.condenser);
        if (enProceso === normalizedScan) {
          setDuplicateInfo({
            scannedSerial: upperCode,
            position: 0,
            reason: "El componente escaneado se encuentra en proceso de montaje.",
          });
          setDuplicateOpen(true);
        } else {
          notifyError(
            "Espera: se está montando " + enProceso + ". Escanea de nuevo en un momento."
          );
        }
        dispatch(
          addEventToPaletizationLog({
            text:
              "Escaneo IGNORADO — montaje en curso (" + enProceso + "). Escaneado: " + upperCode,
            timestamp: new Date().toISOString(),
          })
        );
        return;
      }

      // ── Duplicado: el serial ya está en el pallet ──
      // Se revisa contra la lista del backend y contra los seriales en vuelo,
      // porque componentsList se refresca después del POST de montaje.
      const mountedIndex = componentsList.findIndex(
        (component) =>
          normalizeSerial(component?.condenser_unit_serial) === normalizedScan
      );
      if (mountedIndex !== -1 || inFlightSerialsRef.current.has(normalizedScan)) {
        setDuplicateInfo({
          scannedSerial: upperCode,
          position: mountedIndex !== -1 ? mountedIndex + 1 : 0,
          reason: "",
        });
        setDuplicateOpen(true);
        dispatch(
          addEventToPaletizationLog({
            text:
              "Componente RECHAZADO — serial DUPLICADO, ya montado en este pallet: " +
              upperCode,
            timestamp: new Date().toISOString(),
          })
        );
        return;
      }

      takeMountLock(normalizedScan);
      notifyProductScanned(upperCode);
      setBarcodeProduct(upperCode);
      dispatch(addEventToPaletizationLog({ text: "Producto escaneado: " + upperCode, timestamp: new Date().toISOString() }));
      dispatch(addEventToPaletizationLog({ text: "Consultando resultados de prueba de producto: " + upperCode, timestamp: new Date().toISOString() }));

      const testStatus = await Promise.resolve(dispatch(getTestResults(upperCode)));

      if (testStatus !== 1) {
        releaseMountLock();
        return;
      }

      const condenserMaterial = orderSelected.matnr.slice(-9);

      // Validar que el serial escaneado corresponda al material de la orden.
      // No se necesita genealogía: el serial del condensador comienza con el código de material.
      const cleaned = condenserMaterial.replace(/^0+/, "");
      const dotIdx = cleaned.search(/[.…]/);
      // Comparar el material COMPLETO, no solo un prefijo: dos materiales que
      // comparten los primeros dígitos pero difieren en los últimos (ej. ...130
      // vs ...100) deben rechazarse. Si el material trae punto/elipsis se usa
      // todo lo anterior al separador.
      const expectedPrefix = dotIdx > 0 ? cleaned.slice(0, dotIdx) : cleaned;
      const scannedPrefix = upperCode.slice(0, expectedPrefix.length);

      if (expectedPrefix && scannedPrefix && expectedPrefix !== scannedPrefix) {
        setMismatchInfo({
          expectedMaterial: cleaned,
          scannedSerial: upperCode,
          expectedPrefix,
          scannedPrefix,
        });
        setMismatchOpen(true);
        releaseMountLock();
        dispatch(
          addEventToPaletizationLog({
            text:
              "Componente RECHAZADO — material no coincide con la orden. " +
              "Esperado: " + expectedPrefix +
              " | Escaneado: " + scannedPrefix +
              " (" + upperCode + ")",
            timestamp: new Date().toISOString(),
          })
        );
        return;
      }

      const compressorMaterial = orderSelected?.components?.[0]?.matnr || "-";
      const data = {
        palette: palletSelected.identifier,
        condenser: upperCode,
        compressor: "-",
        compressorMaterial: compressorMaterial,
        condenserMaterial: condenserMaterial,
      };
      // La pieza NO se monta aquí: queda pendiente hasta que la validación
      // automática de genealogía confirme que todos los componentes están OK.
      pendingMountRef.current = { data, condenserMaterial };
      dispatch(getQRThermo(upperCode));
      dispatch(
        addEventToPaletizationLog({
          text:
            "Componente validado: " +
            upperCode +
            ". Esperando validación automática de genealogía para montar.",
          timestamp: new Date().toISOString(),
        })
      );
    } else {
      // ── Scan corto: nuevo pallet ──
      // Distinguir pallet vs material por FORMATO, no por longitud:
      // el pallet SIEMPRE es alfanumérico (al menos una letra, ej. 826ZOP9),
      // mientras que el número de material es 100% numérico (ej. 515380130).
      // Si lo escaneado es puro número, es un material (o un fragmento de
      // serial partido por el lector): NO debe crear un pallet.
      if (!/[A-Z]/.test(upperCode)) {
        notifyError("Eso parece un número de material, no un pallet. Escanea un pallet válido.");
        dispatch(
          addEventToPaletizationLog({
            text: "Escaneo rechazado en creación de pallet (numérico, parece material): " + upperCode,
            timestamp: new Date().toISOString(),
          })
        );
        return;
      }
      handleNew();
      setBarcodePallet(upperCode);
      setIsPalletCreating(true);
      dispatch(addEventToPaletizationLog({ text: "Pallet escaneado: " + upperCode, timestamp: new Date().toISOString() }));
      dispatch(
        createPallet(
          effectiveOrder,
          upperCode,
          orderSelected.matnr.slice(-9),
          metadata.find((obj) => obj.ID_CARACTMATERIAL === 185)?.DE_VALORCARACTMAT
        )
      );
      notifyPalletScanned(upperCode);
      dispatch(addEventToPaletizationLog({ text: "Consultando registro de Pallet: " + upperCode, timestamp: new Date().toISOString() }));
    }
  };

  const reportModalOpen = useSelector(selectPaletizationReportOpen);

  useScanDetection({
    // Ignorar escaneos cuando hay algún modal abierto o un campo editable enfocado
    // (reportes, contraseña de cierre de mes, configuración, órdenes, cantidad de pallet, etc.).
    onComplete: (code) => {
      if (
        reportModalOpen ||
        infoModalOpen ||
        isEditingPalletAmount ||
        mismatchOpen ||
        palletProductMismatchOpen ||
        duplicateOpen ||
        qrValidationModal.open
      ) {
        return;
      }
      const activeEl = document.activeElement;
      if (
        activeEl &&
        (activeEl.tagName === "INPUT" ||
          activeEl.tagName === "TEXTAREA" ||
          activeEl.tagName === "SELECT" ||
          activeEl.isContentEditable)
      ) {
        return;
      }
      if (document.querySelector('[role="dialog"]')) {
        return;
      }
      handleScan(code);
    },
  });

  const [currentStepIndex, setCurrentStepIndex] = useState(0);

  function formatTimestampToDDMMYYYYHHMMSS(timestamp) {
    const date = new Date(timestamp);

    const day = String(date.getDate()).padStart(2, "0");
    const month = String(date.getMonth() + 1).padStart(2, "0");
    const year = date.getFullYear();

    const hours = String(date.getHours()).padStart(2, "0");
    const minutes = String(date.getMinutes()).padStart(2, "0");
    const seconds = String(date.getSeconds()).padStart(2, "0");

    return `${day}/${month}/${year} ${hours}:${minutes}:${seconds}`;
  }

  const stylesOverride = {
    LabelTitle: (step, stepIndex) => ({ marginLeft: "8px", fontSize: 15 }),
    ActiveLabelTitle: (step, stepIndex) => ({
      marginLeft: "0px",
      fontSize: 15,
    }),
    LabelDescription: (step, stepIndex) => ({
      marginLeft: "8px",
      fontSize: 13,
    }),
    ActiveLabelDescription: (step, stepIndex) => ({
      marginLeft: "0px",
      fontSize: 13,
    }),
    LineSeparator: (step, stepIndex) => ({ borderRight: "2px solid #dfdff2" }),
    InactiveLineSeparator: (step, stepIndex) => ({
      borderRight: "2px solid #dfdff2",
    }),
    Bubble: (step, stepIndex) => (
      console.log(stepIndex === currentStepIndex),
      console.log(step.status),
      {
        width: "40px",
        height: "40px",
        backgroundColor: step.status === "skipped" ? "red" : "#15B053",
        color: "#fff",
      }
    ),
    ActiveBubble: (step, stepIndex) => ({
      width: "40px",
      height: "40px",
      backgroundColor: step.status === "skipped" ? "red" : "#15B053",
      color: "#fff",
      background: "#15B053",
      border:
        step.status === "skipped" ? "7px solid #ee9090" : "7px solid #A1DFBA",
    }),
    InActiveBubble: (step, stepIndex) => ({
      width: "40px",
      height: "40px",
      backgroundColor: "#F0F1F3",
      color: "#000000",
    }),
  };
  // useEffect(() => {
  //   setTimeout(() => {
  //     localStorage.removeItem("b-gantt-trial-start");
  //     window.location.reload();
  //   }, 60000);

  // }, []);

  // Se dispara automáticamente en cuanto la genealogía escaneada se valida contra las reglas.
  const handleInspectionComplete = async ({ allOk, nokCount, fanSerial }) => {
    // Reclamo atómico: se toma el montaje pendiente y se vacía la ref ANTES de
    // cualquier await. Este efecto puede dispararse más de una vez por la misma
    // pieza (cada respuesta de genealogía lo re-lanza); si se esperaba al
    // torque con el pendiente todavía puesto, dos ejecuciones montaban el mismo
    // serial y el pallet terminaba con una unidad de más.
    const pending = pendingMountRef.current;
    pendingMountRef.current = null;

    if (!allOk) {
      releaseMountLock();
      notifyError("Validación de genealogía con errores: la pieza no se puede montar");
      dispatch(
        addEventToPaletizationLog({
          text:
            "Componente RECHAZADO en validación de genealogía (" +
            nokCount +
            " con ERROR)" +
            (pending ? ": " + pending.data.condenser : ""),
          timestamp: new Date().toISOString(),
        })
      );
      return;
    }
    if (!pending) {
      return;
    }

    if (!fanSerial) {
      releaseMountLock();
      notifyError("No se encontró el serial del fan en la genealogía: la pieza no se puede montar");
      dispatch(
        addEventToPaletizationLog({
          text:
            "Componente RECHAZADO: falta serial de Fan en la genealogía: " +
            pending.data.condenser,
          timestamp: new Date().toISOString(),
        })
      );
      return;
    }

    // Prueba de torque ECMFAN del fan, justo antes de montar.
    const fanTorqueStatus = await Promise.resolve(dispatch(getFanTorqueResult(fanSerial)));
    if (fanTorqueStatus !== 1) {
      releaseMountLock();
      notifyError("Prueba de torque ECMFAN del fan (" + fanSerial + ") no aprobada: la pieza no se puede montar");
      dispatch(
        addEventToPaletizationLog({
          text:
            "Componente RECHAZADO: torque de fan (" + fanSerial + ") no aprobado: " +
            pending.data.condenser,
          timestamp: new Date().toISOString(),
        })
      );
      return;
    }

    // Última verificación justo antes del POST: entre el escaneo y este punto
    // hubo varias llamadas asíncronas y la lista pudo actualizarse.
    const serialToMount = normalizeSerial(pending.data.condenser);
    const yaMontado =
      inFlightSerialsRef.current.has(serialToMount) ||
      componentsList.some(
        (component) =>
          normalizeSerial(component?.condenser_unit_serial) === serialToMount
      );
    if (yaMontado) {
      releaseMountLock();
      setDuplicateInfo({
        scannedSerial: pending.data.condenser,
        position: 0,
        reason: "El componente escaneado ya quedó registrado en este pallet.",
      });
      setDuplicateOpen(true);
      dispatch(
        addEventToPaletizationLog({
          text:
            "Montaje ABORTADO — el serial ya estaba montado al momento de enviar: " +
            pending.data.condenser,
          timestamp: new Date().toISOString(),
        })
      );
      return;
    }

    inFlightSerialsRef.current.add(serialToMount);
    releaseMountLock();
    dispatch(
      addEventToPaletizationLog({
        text:
          "Validación de genealogía completa (todo OK). Montando componente: " +
          pending.data.condenser,
        timestamp: new Date().toISOString(),
      })
    );
    const mountResult = await Promise.resolve(dispatch(mountComponent(pending.data)));
    dispatch(getMetadataFromOrder(pending.condenserMaterial));

    if (!mountResult?.mounted) {
      // No quedó registrada: se libera el serial para poder reintentar, salvo
      // que el backend la haya rechazado por duplicada (ahí sí está montada).
      if (!mountResult?.duplicate) {
        inFlightSerialsRef.current.delete(serialToMount);
      }
      dispatch(
        addEventToPaletizationLog({
          text:
            "Montaje NO confirmado por el servidor (" +
            (mountResult?.duplicate ? "duplicado" : "error") +
            "): " +
            pending.data.condenser,
          timestamp: new Date().toISOString(),
        })
      );
    }
  };

  function handleNew() {
    setBarcodePallet("Escanea pallet");
    setBarcodeProduct("Escanea producto");
    dispatch(setGlobalStatus(""));
    dispatch(setTestResults([]));
    dispatch(setServiceStatuses({ testResult: null, daqsys: null, ecmfan: null }));
    dispatch(setComponentsJoined(false));
    dispatch(setComponents([]));
    dispatch(setPallet({}));
    dispatch(setDifferentOrderSelected(null));
    dispatch(setQrGenealogy([]));
    pendingMountRef.current = null;
    inFlightSerialsRef.current.clear();
    releaseMountLock();
    setDuplicateOpen(false);
    setDuplicateInfo({ scannedSerial: "", position: 0, reason: "" });
    setHasProcessed(false);
    setPalletProductValidated(false);
    setIsPalletCreating(false);
    setPalletProductMismatchOpen(false);
    setPalletProductMismatchInfo({ expectedProduct: "", scannedProduct: "" });
    setMismatchOpen(false);
    setMismatchInfo({ expectedMaterial: "", scannedSerial: "", expectedPrefix: "", scannedPrefix: "" });
    dispatch(addEventToPaletizationLog({
      text: "Comando NUEVO detectado. Proceso reiniciado.",
      timestamp: new Date().toISOString(),
    }));
  }

  async function handleNotify() {
    setHasProcessed(true);
    const result = await dispatch(
      processInSAP(orderSelected, palletSelected, componentsList, effectiveOrder)
    );
    if (result?.success) {
      dispatch(
        addEventToPaletizationLog({
          text: "Pallet procesado en SAP. Limpiando vista para el siguiente.",
          timestamp: new Date().toISOString(),
        })
      );
      handleNew();
    } else {
      setHasProcessed(false);
    }
  }

  const handlePalletAmountDoubleClick = () => {
    setIsEditingPalletAmount(true);
  };

  const handlePalletAmountChange = (e) => {
    const raw = e.target.value;
    if (raw === "") {
      setEditablePalletAmount("");
      return;
    }
    const parsed = Number(raw);
    if (!Number.isNaN(parsed)) {
      setEditablePalletAmount(parsed);
      if (parsed >= 1) {
        dispatch(setPalletAmount(Math.floor(parsed)));
      }
    }
  };

  const commitPalletAmount = () => {
    setIsEditingPalletAmount(false);
    const parsed = Number(editablePalletAmount);
    const safeValue = !Number.isNaN(parsed) && parsed >= 1 ? Math.floor(parsed) : 1;
    setEditablePalletAmount(safeValue);
    dispatch(setPalletAmount(safeValue));
  };

  const handlePalletAmountBlur = () => {
    commitPalletAmount();
  };

  const handlePalletAmountKeyPress = (e) => {
    if (e.key === "Enter") {
      commitPalletAmount();
    }
  };

  function buildTreeData(obj) {
    if (typeof obj === "undefined" || Object.keys(obj).length === 0) {
      console.log("Boom undefined");
      return [];
    } else {
      const treeData = [];
      const mainMatnr = obj.matnr.slice(-9); // Obtener los últimos 9 caracteres de matnr

      const parentNode = {
        id: 1,
        label: mainMatnr,
        children: [],
      };

      const childNode = {
        id: 2,
        label: obj.components[0]?.matnr ?? "",
      };

      parentNode.children.push(childNode);
      treeData.push(parentNode);

      return treeData;
    }
  }

  const [expandedNodes, setExpandedNodes] = useState([]);

  const toggleNode = (nodeId) => {
    if (expandedNodes.includes(nodeId)) {
      setExpandedNodes(expandedNodes.filter((id) => id !== nodeId));
    } else {
      setExpandedNodes([...expandedNodes, nodeId]);
    }
  };

  const renderNode = (node) => {
    const isNodeExpanded = expandedNodes.includes(node.id);
    const hasChildNodes = node.children && node.children.length > 0;

    return (
      <div key={node.id} className="tree-node">
        <div
          className={`tree-node__label ${
            hasChildNodes ? "tree-node__label--clickable" : ""
          }`}
          onClick={() => hasChildNodes && toggleNode(node.id)}
        >
          {hasChildNodes && (
            <span
              className={`tree-node__icon ${
                isNodeExpanded
                  ? "tree-node__icon--expanded"
                  : "tree-node__icon--collapsed"
              }`}
            ></span>
          )}
          {node.label}
        </div>
        {isNodeExpanded && hasChildNodes && (
          <div className="tree-node__children">
            {node.children.map((childNode) => renderNode(childNode))}
          </div>
        )}
      </div>
    );
  };

  return (
    <>
      <div className="px-4 sm:px-6 lg:px-8 py-2 w-full max-w-10xl mx-auto">
        <div className="max-w-full mx-4 py-0 sm:mx-auto sm:px-6 lg:px-4">
          <header>
            <div className="mt-8">
              <div className="flex items-center justify-between h-16 -mb-px">
                <h3 className="text-black text-2xl capitalize font-semibold text-gray-400 tracking-tight">
                  Paletización
                </h3>
                {/* Header: Right side */}
                <div className="flex items-center space-x-3">
                  {Object.keys(orderSelected).length === 0 ? null : (
                    <button
                      onClick={(e) => {
                        handleNew();
                        e.currentTarget.blur();
                      }}
                      className="border border-slate-300 rounded w-32 h-12 text-base flex justify-center font-semibold"
                    >
                      <Add
                        className="mr-2 my-auto bg-transparent"
                        color="black"
                        size={20}
                      />
                      <span className="my-auto text-black font-semibold">
                        NUEVO
                      </span>
                    </button>
                  )}
                  <div>
                    <ReactToPrint
                      trigger={() => (
                        <button
                          onClick={(e) => {
                            e.currentTarget.blur();
                          }}
                          className={
                            globalStatus === 1
                              ? "w-64 h-12 bg-primary rounded text-white text-base flex justify-center hover:bg-green-500"
                              : "w-64 h-12 bg-secondary rounded text-black text-base flex justify-center hover:text-white disabled:pointer-events-none"
                          }
                          disabled={globalStatus != 1}
                        >
                          <Barcode
                            className="mr-2 my-auto bg-transparent"
                            color="#ffff"
                            size={20}
                          />
                          <span className="bg-transparent my-auto text-white font-semibold hover:bg-green-500">
                            Imprimir etiqueta
                          </span>
                        </button>
                      )}
                      content={() => labelRef.current}
                    />
                    <div style={{ display: "none" }}>
                      <LabelPrinting
                        ref={labelRef}
                        qrValue={barcodeProduct}
                        metadata={metadata}
                      />
                    </div>
                  </div>
                  <BrowserPrintComponent barcodeProduct={barcodeProduct} />
                  {componentsList.length === 0 ? null : isLoading ? (
                    <button
                      onClick={handleNotify}
                      className={
                        "w-64 h-12 btn bg-primary text-white disabled:border-slate-200 disabled:bg-slate-100 disabled:text-slate-400 disabled:cursor-not-allowed shadow-none"
                      }
                      disabled={true}
                    >
                      <svg
                        className="animate-spin bg-transparent w-4 h-4 fill-current shrink-0 mr-2"
                        viewBox="0 0 16 16"
                      >
                        <path d="M8 16a7.928 7.928 0 01-3.428-.77l.857-1.807A6.006 6.006 0 0014 8c0-3.309-2.691-6-6-6a6.006 6.006 0 00-5.422 8.572l-1.806.859A7.929 7.929 0 010 8c0-4.411 3.589-8 8-8s8 3.589 8 8-3.589 8-8 8z" />
                      </svg>
                      <span className="bg-transparent my-auto text-white font-semibold">
                        Cargando...
                      </span>
                    </button>
                  ) : (
                    <button
                      onClick={(e) => {
                        handleNotify();
                        e.currentTarget.blur();
                      }}
                      className={
                        // Bloqueado si: ya se procesó en sesión, faltan componentes,
                        // no queda nada pendiente de enviar a SAP, o el pallet ya se intentó procesar (persistente).
                        hasProcessed ||
                        componentsList.length < editablePalletAmount ||
                        !componentsList.some((component) => component.send_to_sap === false) ||
                        palletSelected?.sap_attempted
                          ? "w-64 h-12 bg-secondary rounded text-slate-400 text-base flex justify-center cursor-not-allowed opacity-70"
                          : "w-64 h-12 bg-primary rounded text-white text-base flex justify-center hover:bg-green-500"
                      }
                      disabled={
                        // El botón se bloquea si: ya se procesó en sesión, faltan componentes,
                        // no queda nada pendiente de enviar a SAP, o el pallet ya se intentó procesar (persistente).
                        // El reproceso se hace desde la pantalla de Logs.
                        hasProcessed ||
                        componentsList.length < editablePalletAmount ||
                        !componentsList.some((component) => component.send_to_sap === false) ||
                        palletSelected?.sap_attempted
                      }
                    >
                      <span className="bg-transparent my-auto text-white font-semibold">
                        Procesar
                      </span>
                    </button>
                  )}
                </div>
              </div>
            </div>
          </header>

          <div className="max-w-full mx-4 py-0 sm:mx-auto">
            <div className="sm:flex sm:space-x-4">
              <section className="inline-block align-bottom rounded-lg border border-slate-200 text-left overflow-hidden mb-4 w-full sm:w-1/3 sm:my-4">
                <div className="bg-white p-5">
                  <div className="sm:flex sm:items-start bg-white">
                    <div className="bg-white text-center sm:mt-0 sm:ml-2 sm:text-left">
                      <div className="flex items-center">
                        <Grid8 className="mr-2" color="#A0A2A6" size={20} />
                        <h3 className="bg-white text-md font-medium text-gray">
                          Pallet
                        </h3>
                      </div>

                      <p className="bg-white text-3xl font-bold text-black">
                        {Object.keys(orderSelected).length === 0
                          ? "Selecciona órden"
                          : barcodePallet}
                      </p>
                    </div>
                  </div>
                </div>
              </section>

              <section className="inline-block align-bottom rounded-lg border border-slate-200 text-left overflow-hidden mb-4 w-full sm:w-1/3 sm:my-4">
                <div className="bg-white p-5">
                  <div className="sm:flex sm:items-start bg-white">
                    <div className="bg-white text-center sm:mt-0 sm:ml-2 sm:text-left">
                      <div className="flex items-center">
                        <Category className="mr-2" color="#A0A2A6" size={20} />
                        <h3 className="bg-white text-md font-medium text-gray">
                          Número serial actual
                        </h3>
                      </div>

                      <p className="bg-white text-3xl font-bold text-black">
                        {Object.keys(orderSelected).length === 0
                          ? "--------"
                          : barcodeProduct}
                      </p>
                    </div>
                  </div>
                </div>
              </section>

              <section className="inline-block align-bottom rounded-lg border border-slate-200 text-left overflow-hidden mb-4 w-full sm:w-1/6 sm:my-4">
                <div className="bg-white p-5">
                  <div className="sm:flex sm:items-start bg-white">
                    <div className="bg-white text-center sm:mt-0 sm:ml-2 sm:text-left">
                      <div className="flex items-center">
                        <HashtagSquare
                          variant="Outline"
                          className="mr-2"
                          color="#A0A2A6"
                          size={20}
                        />
                        <h3 className="bg-white text-md font-medium text-gray">
                          Cantidad pallet
                        </h3>
                      </div>

                      <p className="bg-white text-3xl font-bold text-black">
                        {isEditingPalletAmount ? (
                          <input
                            type="number"
                            value={editablePalletAmount}
                            onChange={handlePalletAmountChange}
                            onBlur={handlePalletAmountBlur}
                            onKeyPress={handlePalletAmountKeyPress}
                            className="bg-transparent border-b-2 border-blue-500 outline-none text-3xl font-bold text-black w-20"
                            autoFocus
                            min="1"
                          />
                        ) : (
                          <span
                            onDoubleClick={handlePalletAmountDoubleClick}
                            className="cursor-pointer hover:bg-gray-100 px-2 py-1 rounded"
                            title="Double click to edit"
                          >
                            {editablePalletAmount}
                          </span>
                        )}
                      </p>
                    </div>
                  </div>
                </div>
              </section>

              <section className="inline-block align-bottom rounded-lg border border-slate-200 text-left overflow-hidden mb-4 w-full sm:w-1/6 sm:my-4">
                <div className="bg-white p-5">
                  <div className="sm:flex sm:items-start bg-white">
                    <div className="bg-white text-center sm:mt-0 sm:ml-2 sm:text-left">
                      <div className="flex items-center">
                        <Health className="mr-2" color="#A0A2A6" size={20} />
                        <h3 className="bg-white text-md font-medium text-gray">
                          Total montados
                        </h3>
                      </div>

                      <p className="bg-white text-3xl font-bold text-black">
                        {Object.keys(orderSelected).length === 0
                          ? "--------"
                          : componentsList.length}
                      </p>
                    </div>
                  </div>
                </div>
              </section>
            </div>
            {/* Banner: pallet cerrado */}
            {hasPallet && palletSelected?.sap_attempted && (
              <div className="bg-red-50 border-2 border-red-500 rounded-lg px-5 py-3 mb-4 flex items-center space-x-3">
                <svg className="shrink-0 text-red-500 w-6 h-6" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={2}>
                  <path strokeLinecap="round" strokeLinejoin="round" d="M12 15v2m0 0v2m0-2h2m-2 0H10m2-11a7 7 0 100 14 7 7 0 000-14z" />
                  <path strokeLinecap="round" strokeLinejoin="round" d="M12 9v4" />
                </svg>
                <div>
                  <p className="font-semibold text-red-800 text-sm">
                    Pallet cerrado — ya fue procesado en SAP
                  </p>
                  <p className="text-xs text-red-700 mt-0.5">
                    No se pueden realizar nuevas acciones. Escanea un nuevo pallet o reprocésalo desde Logs.
                  </p>
                </div>
              </div>
            )}

            {/* Banner: paso 2 — escanear código de producto del pallet */}
            {hasPallet && !palletProductValidated && (
              <div className="bg-amber-50 border-2 border-amber-400 rounded-lg px-5 py-3 mb-4 flex items-center space-x-3">
                <svg className="shrink-0 text-amber-500 w-6 h-6" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={2}>
                  <path strokeLinecap="round" strokeLinejoin="round" d="M12 9v2m0 4h.01M10.29 3.86L1.82 18a2 2 0 001.71 3h16.94a2 2 0 001.71-3L13.71 3.86a2 2 0 00-3.42 0z" />
                </svg>
                <div>
                  <p className="font-semibold text-amber-800 text-sm">
                    Paso 2: Escanea el código de producto impreso en el pallet
                  </p>
                  <p className="text-xs text-amber-700 mt-0.5">
                    Código esperado:&nbsp;
                    <span className="font-mono font-bold">{expectedProductCode}</span>
                  </p>
                </div>
              </div>
            )}

            <div className="sm:flex sm:space-x-4">
              <div
                className="flex flex-col w-1/3"
                style={{ paddingRight: "7px" }}
              >
                <section className="inline-block align-bottom rounded-lg border border-slate-200 text-left overflow-hidden mb-4 w-full sm:my-4">
                  <div className="bg-white p-5">
                    <div className="sm:flex sm:items-start bg-white">
                      <div className="bg-white text-center sm:mt-0 sm:ml-2 sm:text-left">
                        <div className="flex items-center">
                          <Notepad2
                            className="mr-2"
                            color="#A0A2A6"
                            size={20}
                          />
                          <h3 className="bg-white text-md font-medium text-gray">
                            Órden
                          </h3>
                        </div>
                        <p className="bg-white text-3xl font-bold text-black">
                          {Object.keys(orderSelected).length === 0
                            ? "Selecciona órden"
                            : effectiveOrder}
                        </p>
                      </div>
                    </div>
                  </div>
                </section>

                <section className="inline-block align-bottom rounded-lg border border-slate-200 text-left overflow-hidden mb-4 w-full sm:my-4">
                  <div className="bg-white p-5">
                    <div className="sm:flex sm:items-start bg-white">
                      <div className="bg-white text-center sm:mt-0 sm:ml-2 sm:text-left">
                        <div className="flex items-center">
                          <Box1
                            variant="Outline"
                            className="mr-2"
                            color="#A0A2A6"
                            size={20}
                          />
                          <h3 className="bg-white text-md font-medium text-gray">
                            Producto
                          </h3>
                        </div>
                        <p className="bg-white text-3xl font-bold text-black">
                          {Object.keys(orderSelected).length === 0
                            ? "--------"
                            : orderSelected.matnr.slice(-9)}
                        </p>
                      </div>
                    </div>
                  </div>
                </section>
              </div>

              <section className="inline-block align-bottom rounded-lg border border-slate-200 text-left overflow-hidden mb-4 w-full sm:w-1/3 sm:my-4">
                <div className="bg-white p-5">
                  <h3 className="bg-white text-md font-medium text-gray">
                    Resultados de pruebas
                  </h3>
                  <h3 className="bg-white text-2xl font-semibold text-black">
                    {testResultsList && testResultsList.length > 0 ? (
                      <div>
                        Estado global:{" "}
                        <span
                          className={
                            globalStatus === 1 ? "text-primary" : "text-red-500"
                          }
                        >
                          {globalStatus === 1 ? "OK" : "Error"}
                        </span>
                        <TestServiceSemaphore serviceStatuses={serviceStatuses} />
                      </div>
                    ) : (
                      <p className="text-black">
                        Resultados de pruebas no disponibles
                      </p>
                    )}
                  </h3>
                  <div
                    className="flex grid justify-start"
                    style={{ marginLeft: "-10px", marginTop: "10px" }}
                  >
                    {testResultsList && testResultsList.length > 0 ? (
                      <div>
                        <Stepper
                          className="!ml-0"
                          steps={testResultsList}
                          currentStepIndex={2}
                          styles={stylesOverride}
                        />

                        {/* Muestra los detalles de los resultados de prueba aquí si es necesario */}
                      </div>
                    ) : (
                      <p className="text-black ml-3"></p>
                    )}
                    <div></div>
                  </div>
                </div>
              </section>

              <section
                style={{
                  maxHeight: "645px",
                  minHeight: "200px",
                  overflowY: "scroll",
                }}
                className="inline-block align-bottom rounded-lg border border-slate-200 text-left overflow-hidden mb-4 w-full sm:my-4 w-3/4"
              >
                <div className="bg-white p-5">
                  <h3 className="bg-white text-md font-medium text-gray">
                    Listado de componentes
                  </h3>
                  <div
                    className="flex justify-start"
                    style={{ marginLeft: "-10px" }}
                  >
                    <ComponentsTable selectedItems={handleSelectedItems} />
                    <div></div>
                  </div>
                </div>
              </section>
            </div>
          </div>

          <hr className="solid" />
          <div className="mt-8 flex">
            <h3 className="text-black text-2xl capitalize font-semibold text-gray-400 tracking-tight">
              Información adicional
            </h3>
          </div>

          <div className="sm:flex sm:space-x-4 mt-4">
            <div className="w-full sm:w-1/3">
              <section
                style={{ height: "245px", overflowY: "scroll" }}
                className="inline-block align-bottom rounded-lg border border-slate-200 text-left mb-4 w-full sm:my-4"
              >
              <div className="bg-white p-5">
                <h3 className="bg-white text-md font-medium text-gray">
                  Log de eventos
                </h3>
                <div
                  className="bg-white text-sm text-black"
                  style={{ maxHeight: "450px", overflowY: "auto" }}
                >
                  {paletizationLog
                    .slice()
                    .reverse()
                    .map((event, index, array) => (
                      <p
                        key={index}
                        style={{ fontWeight: index === 0 ? "bold" : "normal" }}
                      >
                        <span style={{ color: "green" }}>
                          {formatTimestampToDDMMYYYYHHMMSS(event.timestamp)}
                        </span>{" "}
                        - {event.text}{" "}
                      </p>
                    ))}
                </div>
              </div>
              </section>
            </div>

            <GenealogyChecklist onComplete={handleInspectionComplete} />
          </div>
        </div>
      </div>

      <CompressorMismatchModal
        open={mismatchOpen}
        onClose={() => setMismatchOpen(false)}
        expectedMaterial={mismatchInfo.expectedMaterial}
        scannedSerial={mismatchInfo.scannedSerial}
        expectedPrefix={mismatchInfo.expectedPrefix}
        scannedPrefix={mismatchInfo.scannedPrefix}
      />

      <PalletProductMismatchModal
        open={palletProductMismatchOpen}
        onClose={() => setPalletProductMismatchOpen(false)}
        expectedProduct={palletProductMismatchInfo.expectedProduct}
        scannedProduct={palletProductMismatchInfo.scannedProduct}
      />

      <DuplicateSerialModal
        open={duplicateOpen}
        onClose={() => setDuplicateOpen(false)}
        scannedSerial={duplicateInfo.scannedSerial}
        position={duplicateInfo.position}
        reason={duplicateInfo.reason}
      />

      <QrLabelValidationModal
        open={qrValidationModal.open}
        onClose={() => setQrValidationModal((prev) => ({ ...prev, open: false }))}
        allOk={qrValidationModal.allOk}
        serialNo={qrValidationModal.serialNo}
        rows={qrValidationModal.rows}
        errorMessage={qrValidationModal.errorMessage}
      />

      <ModalBlank
        id="info-modal"
        modalOpen={infoModalOpen}
        setModalOpen={setInfoModalOpen}
      >
        <div className="p-5 flex space-x-4">
          {/* Icon */}
          <div className="w-10 h-10 rounded-full flex items-center justify-center shrink-0 bg-rose-100">
            <svg
              className="w-4 h-4 shrink-0 fill-current text-rose-500"
              viewBox="0 0 16 16"
            >
              <path d="M8 0C3.6 0 0 3.6 0 8s3.6 8 8 8 8-3.6 8-8-3.6-8-8-8zm1 12H7V7h2v5zM8 6c-.6 0-1-.4-1-1s.4-1 1-1 1 .4 1 1-.4 1-1 1z" />
            </svg>
          </div>
          {/* Content */}
          <div>
            {/* Modal header */}
            <div className="mb-2">
              <div className="text-lg font-semibold text-slate-800 text-left">
                No es posible montar {barcodeProduct}
              </div>
            </div>
            {/* Modal content */}
            <div className="text-sm mb-10 text-left">
              <div className="space-y-2">
                <p>
                  El componente no puede ser montado ya que hay uno o más
                  errores en sus pruebas, es posible que el componente se
                  encuentre dañado:
                </p>
                <h3 className="bg-white text-md font-medium text-gray">
                  Semáforo
                </h3>
                <h3 className="bg-white text-2xl font-semibold text-black">
                  {globalStatus !== "" ? (
                    <div>
                      Estado global:{" "}
                      <span
                        className={
                          globalStatus === 1 ? "text-primary" : "text-red-500"
                        }
                      >
                        {globalStatus === 1 ? "OK" : "Error"}
                      </span>
                      <TestServiceSemaphore serviceStatuses={serviceStatuses} />
                    </div>
                  ) : (
                    <p className="text-black">
                      Resultados de pruebas no disponibles.
                    </p>
                  )}
                </h3>
                <div
                  className="flex grid justify-start"
                  style={{ marginLeft: "-10px", marginTop: "10px" }}
                >
                  {testResultsList && testResultsList.length > 0 ? (
                    <div>
                      <Stepper
                        className="!ml-0"
                        steps={testResultsList}
                        currentStepIndex={2}
                        styles={stylesOverride}
                      />

                      {/* Muestra los detalles de los resultados de prueba aquí si es necesario */}
                    </div>
                  ) : (
                    <p className="text-black ml-3"></p>
                  )}
                  <div></div>
                </div>
              </div>
            </div>
            {/* Modal footer */}
            <div className="flex flex-wrap justify-end">
              <button
                className="btn-sm bg-primary hover:primary text-white"
                onClick={(e) => {
                  e.stopPropagation();
                  setInfoModalOpen(false);
                }}
              >
                Entendido
              </button>
            </div>
          </div>
        </div>
      </ModalBlank>
    </>
  );
}

export default PaletizationView;
