import { useCallback, useEffect, useRef, useState } from "react";
import { useDispatch, useSelector } from "react-redux";
import useScanDetection from "./useScanDetection";
import { useMountLock } from "./useMountLock";
import { useQrLabelValidation } from "./useQrLabelValidation";
import {
  getMetadataFromOrder,
  metadataOrderSelected,
  palletAmount as selectPalletAmount,
  selectOrderSelected,
  differentOrderSelected,
  setDifferentOrderSelected,
  getQRThermo,
  setQrGenealogy,
} from "../store/slice/orderSelectedSlice";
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
  getCameraThermoResult,
  getTestResults,
  selectGlobalStatus,
  selectServiceStatuses,
  selectTestResults,
  setGlobalStatus,
  setServiceStatuses,
  setTestResults,
} from "../store/slice/testResultSlice";
import { selectPaletizationReportOpen } from "../store/slice/reportsSlice";
import {
  notifyError,
  notifyPalletScanned,
  notifyPalletProductValidated,
  notifyProductScanned,
} from "../partials/paletization/Toasts";
import {
  cleanScannedCode,
  extractExpectedMaterialPrefix,
  hasValidPallet,
  normalizeSerial,
} from "../utils/paletizationUtils";

const INITIAL_MISMATCH_INFO = {
  expectedMaterial: "",
  scannedSerial: "",
  expectedPrefix: "",
  scannedPrefix: "",
};

const INITIAL_PALLET_PRODUCT_MISMATCH_INFO = {
  expectedProduct: "",
  scannedProduct: "",
};

const INITIAL_DUPLICATE_INFO = {
  scannedSerial: "",
  position: 0,
  reason: "",
};

const INITIAL_SERVICE_STATUSES = {
  testResult: null,
  daqsys: null,
  ecmfan: null,
  thermoCamera: null,
};

/**
 * Orquesta todo el flujo de paletización:
 * - Escaneo de pallet, validación de código de producto del pallet y montaje de componentes.
 * - Control de concurrencia (candado de montaje + seriales en vuelo).
 * - Validación post-genealogía (torque ECMFAN, cámara Thermo CDU TFS) y envío a SAP.
 * - Estado de modales de validación y reinicio de sesión.
 */
export function usePaletizationFlow({ isEditingPalletAmount = false } = {}) {
  const dispatch = useDispatch();

  // ── Selectores Redux ──
  const testResultsList = useSelector(selectTestResults);
  const globalStatus = useSelector(selectGlobalStatus);
  const serviceStatuses = useSelector(selectServiceStatuses);
  const orderSelected = useSelector(selectOrderSelected);
  const overrideOrder = useSelector(differentOrderSelected);
  const metadata = useSelector(metadataOrderSelected);
  const palletamount = useSelector(selectPalletAmount);
  const paletizationLog = useSelector(selectPaletizationLog);
  const palletSelected = useSelector(selectPallet);
  const componentsList = useSelector(selectComponents);
  const isLoading = useSelector(selectLoadingProcessInSap);
  const reportModalOpen = useSelector(selectPaletizationReportOpen);

  // ── Derivados reactivos ──
  const effectiveOrder = overrideOrder ?? orderSelected?.aufnr;
  const hasPallet = hasValidPallet(palletSelected);
  const expectedProductCode = (orderSelected?.matnr?.slice(-9) ?? "").toUpperCase();

  // ── Estado del flujo de escaneo y proceso ──
  const [barcodePallet, setBarcodePallet] = useState("Escanea pallet");
  const [barcodeProduct, setBarcodeProduct] = useState("Escanea producto");
  const [hasProcessed, setHasProcessed] = useState(false);
  const [palletProductValidated, setPalletProductValidated] = useState(false);
  const [isPalletCreating, setIsPalletCreating] = useState(false);

  // ── Estado de modales ──
  const [infoModalOpen, setInfoModalOpen] = useState(false);
  const [mismatchOpen, setMismatchOpen] = useState(false);
  const [mismatchInfo, setMismatchInfo] = useState(INITIAL_MISMATCH_INFO);
  const [palletProductMismatchOpen, setPalletProductMismatchOpen] = useState(false);
  const [palletProductMismatchInfo, setPalletProductMismatchInfo] = useState(
    INITIAL_PALLET_PRODUCT_MISMATCH_INFO
  );
  const [duplicateOpen, setDuplicateOpen] = useState(false);
  const [duplicateInfo, setDuplicateInfo] = useState(INITIAL_DUPLICATE_INFO);

  const logEvent = useCallback(
    (text) => {
      dispatch(
        addEventToPaletizationLog({
          text,
          timestamp: new Date().toISOString(),
        })
      );
    },
    [dispatch]
  );

  const { qrValidationModal, setQrValidationModal, handleValidateQrLabel } =
    useQrLabelValidation({ onLog: logEvent });

  // Montaje pendiente de validación: se llena al validar el escaneo
  // y solo se ejecuta cuando la validación automática de genealogía da todo OK.
  const pendingMountRef = useRef(null);

  // Seriales ya enviados a montar cuya fila todavía no llega en componentsList.
  const inFlightSerialsRef = useRef(new Set());

  const { mountingSerialRef, takeMountLock, releaseMountLock } = useMountLock({
    onTimeout: (serial) => {
      pendingMountRef.current = null;
      notifyError(
        "El componente " +
          serial +
          " no completó su validación. Escanéalo de nuevo."
      );
      logEvent(
        "Montaje LIBERADO por tiempo de espera (sin respuesta de validación): " +
          serial
      );
    },
  });

  // Reinicio compartido entre el montaje de la vista y el botón "NUEVO".
  const resetProcessState = useCallback(
    (logMessage) => {
      setBarcodePallet("Escanea pallet");
      setBarcodeProduct("Escanea producto");
      dispatch(setGlobalStatus(""));
      dispatch(setTestResults([]));
      dispatch(setServiceStatuses(INITIAL_SERVICE_STATUSES));
      dispatch(setComponentsJoined(false));
      dispatch(setComponents([]));
      dispatch(setPallet({}));
      dispatch(setDifferentOrderSelected(null));
      dispatch(setQrGenealogy([]));
      pendingMountRef.current = null;
      inFlightSerialsRef.current.clear();
      releaseMountLock();
      setDuplicateOpen(false);
      setDuplicateInfo(INITIAL_DUPLICATE_INFO);
      setHasProcessed(false);
      setPalletProductValidated(false);
      setIsPalletCreating(false);
      setPalletProductMismatchOpen(false);
      setPalletProductMismatchInfo(INITIAL_PALLET_PRODUCT_MISMATCH_INFO);
      setMismatchOpen(false);
      setMismatchInfo(INITIAL_MISMATCH_INFO);
      logEvent(logMessage);
    },
    [dispatch, logEvent, releaseMountLock]
  );

  const handleNew = useCallback(() => {
    resetProcessState("Comando NUEVO detectado. Proceso reiniciado.");
  }, [resetProcessState]);

  // Cleanup al montar la vista: mismo comportamiento que "Nuevo".
  useEffect(() => {
    resetProcessState("Vista iniciada. Estado reiniciado.");
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  // Cuando la lista del backend ya refleja un serial que teníamos "en vuelo",
  // se libera del set: a partir de ahí la propia componentsList lo detecta como
  // duplicado.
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
      if (palletSelected.sap_attempted) {
        notifyError(
          "Este pallet ya fue cerrado — no se pueden realizar nuevas acciones."
        );
        logEvent(
          "Pallet cerrado cargado: " +
            palletSelected.identifier +
            " — acciones bloqueadas."
        );
      }
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [palletSelected?.identifier]);

  // ── Flujo de validación del código de producto del pallet (Paso 2) ──
  const handlePalletProductScan = (formattedCode, upperCode) => {
    if (palletSelected?.sap_attempted) {
      notifyError("Este pallet ya fue cerrado. Escanea un nuevo pallet.");
      return;
    }
    if (formattedCode.length >= 11) {
      notifyError(
        "Escanea primero el código de producto del pallet antes de montar un componente"
      );
      logEvent(
        "Intento de montar componente sin validar producto del pallet: " +
          upperCode
      );
      return;
    }
    if (upperCode === expectedProductCode) {
      setPalletProductValidated(true);
      notifyPalletProductValidated(upperCode);
      logEvent("Producto del pallet validado: " + upperCode);
      return;
    }
    setPalletProductMismatchInfo({
      expectedProduct: expectedProductCode,
      scannedProduct: upperCode,
    });
    setPalletProductMismatchOpen(true);
    logEvent(
      "Producto del pallet RECHAZADO. Esperado: " +
        expectedProductCode +
        " | Escaneado: " +
        upperCode
    );
  };

  // ── Flujo de escaneo de componente (scan largo >= 11) ──
  const handleComponentScan = async (upperCode) => {
    if (!hasPallet) {
      notifyError("Escanea primero el pallet antes de montar un componente");
      logEvent("Intento de montar componente sin pallet escaneado: " + upperCode);
      return;
    }

    if (palletSelected?.sap_attempted) {
      notifyError("Este pallet ya fue cerrado. Escanea un nuevo pallet.");
      return;
    }

    // Límite de cantidad de pallet (incluye piezas en vuelo y en validación).
    const enVuelo =
      inFlightSerialsRef.current.size + (pendingMountRef.current ? 1 : 0);
    const totalComprometido = componentsList.length + enVuelo;
    const numericPalletAmount = Number(palletamount);
    if (numericPalletAmount > 0 && totalComprometido >= numericPalletAmount) {
      notifyError("Cantidad de pallet ya está completada");
      logEvent(
        "Escaneo RECHAZADO — pallet completo (" +
          totalComprometido +
          "/" +
          numericPalletAmount +
          "): " +
          upperCode
      );
      return;
    }

    const normalizedScan = normalizeSerial(upperCode);

    // Candado: un solo componente en proceso a la vez.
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
          "Espera: se está montando " +
            enProceso +
            ". Escanea de nuevo en un momento."
        );
      }
      logEvent(
        "Escaneo IGNORADO — montaje en curso (" +
          enProceso +
          "). Escaneado: " +
          upperCode
      );
      return;
    }

    // Duplicado: el serial ya está en el pallet (confirmado o en vuelo).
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
      logEvent(
        "Componente RECHAZADO — serial DUPLICADO, ya montado en este pallet: " +
          upperCode
      );
      return;
    }

    takeMountLock(normalizedScan);
    notifyProductScanned(upperCode);
    setBarcodeProduct(upperCode);
    logEvent("Producto escaneado: " + upperCode);
    logEvent("Consultando resultados de prueba de producto: " + upperCode);

    const testStatus = await Promise.resolve(dispatch(getTestResults(upperCode)));

    if (testStatus !== 1) {
      releaseMountLock();
      return;
    }

    const condenserMaterial = orderSelected.matnr.slice(-9);
    const { cleaned, expectedPrefix } =
      extractExpectedMaterialPrefix(condenserMaterial);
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
      logEvent(
        "Componente RECHAZADO — material no coincide con la orden. " +
          "Esperado: " +
          expectedPrefix +
          " | Escaneado: " +
          scannedPrefix +
          " (" +
          upperCode +
          ")"
      );
      return;
    }

    const compressorMaterial = orderSelected?.components?.[0]?.matnr || "-";
    const data = {
      palette: palletSelected.identifier,
      condenser: upperCode,
      compressor: "-",
      compressorMaterial,
      condenserMaterial,
    };

    pendingMountRef.current = { data, condenserMaterial };
    dispatch(getQRThermo(upperCode));
    logEvent(
      "Componente validado: " +
        upperCode +
        ". Esperando validación automática de genealogía para montar."
    );
  };

  // ── Flujo de escaneo de nuevo pallet (scan corto) ──
  const handlePalletScan = (upperCode) => {
    if (!/[A-Z]/.test(upperCode)) {
      notifyError(
        "Eso parece un número de material, no un pallet. Escanea un pallet válido."
      );
      logEvent(
        "Escaneo rechazado en creación de pallet (numérico, parece material): " +
          upperCode
      );
      return;
    }
    handleNew();
    setBarcodePallet(upperCode);
    setIsPalletCreating(true);
    logEvent("Pallet escaneado: " + upperCode);
    dispatch(
      createPallet(
        effectiveOrder,
        upperCode,
        orderSelected.matnr.slice(-9),
        Array.isArray(metadata)
          ? metadata.find((obj) => obj.ID_CARACTMATERIAL === 185)?.DE_VALORCARACTMAT
          : undefined
      )
    );
    notifyPalletScanned(upperCode);
    logEvent("Consultando registro de Pallet: " + upperCode);
  };

  const handleScan = async (rawCode) => {
    const formattedCode = cleanScannedCode(rawCode);

    if (formattedCode.toUpperCase().includes("CDUASSEMBLYSN")) {
      handleValidateQrLabel(formattedCode);
      return;
    }

    const upperCode = formattedCode.toUpperCase();

    if (!orderSelected?.matnr) {
      notifyError("Selecciona una orden antes de escanear.");
      return;
    }

    if (isPalletCreating) {
      notifyError(
        "Esperando confirmación del pallet, intenta de nuevo en un momento."
      );
      return;
    }

    if (hasPallet && !palletProductValidated) {
      handlePalletProductScan(formattedCode, upperCode);
      return;
    }

    if (formattedCode.length >= 11) {
      await handleComponentScan(upperCode);
    } else {
      handlePalletScan(upperCode);
    }
  };

  // Escucha global del escáner de códigos de barras.
  useScanDetection({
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
      const hasVisibleDialog = Array.from(
        document.querySelectorAll('[role="dialog"]')
      ).some((el) => {
        const style = window.getComputedStyle(el);
        return style.display !== "none" && style.visibility !== "hidden";
      });
      if (hasVisibleDialog) {
        return;
      }
      handleScan(code);
    },
  });

  // Se dispara automáticamente en cuanto la genealogía escaneada se valida contra las reglas.
  const handleInspectionComplete = async ({
    allOk,
    nokCount,
    fanSerial,
    thermoSerial,
  }) => {
    // Reclamo atómico antes de cualquier await.
    const pending = pendingMountRef.current;
    pendingMountRef.current = null;

    if (!allOk) {
      releaseMountLock();
      notifyError(
        "Validación de genealogía con errores: la pieza no se puede montar"
      );
      logEvent(
        "Componente RECHAZADO en validación de genealogía (" +
          nokCount +
          " con ERROR)" +
          (pending ? ": " + pending.data.condenser : "")
      );
      return;
    }
    if (!pending) {
      return;
    }

    if (!fanSerial) {
      releaseMountLock();
      notifyError(
        "No se encontró el serial del fan en la genealogía: la pieza no se puede montar"
      );
      logEvent(
        "Componente RECHAZADO: falta serial de Fan en la genealogía: " +
          pending.data.condenser
      );
      return;
    }

    const fanTorqueStatus = await Promise.resolve(
      dispatch(getFanTorqueResult(fanSerial))
    );
    if (fanTorqueStatus !== 1) {
      releaseMountLock();
      notifyError(
        "Prueba de torque ECMFAN del fan (" +
          fanSerial +
          ") no aprobada: la pieza no se puede montar"
      );
      logEvent(
        "Componente RECHAZADO: torque de fan (" +
          fanSerial +
          ") no aprobado: " +
          pending.data.condenser
      );
      return;
    }

    const cameraSerial = pending.data.condenser || thermoSerial;
    if (!cameraSerial) {
      releaseMountLock();
      notifyError(
        "No se encontró el serial de la unidad CDU: la pieza no se puede montar"
      );
      logEvent(
        "Componente RECHAZADO: falta serial de unidad CDU para prueba de cámaras"
      );
      return;
    }

    const thermoCameraStatus = await Promise.resolve(
      dispatch(getCameraThermoResult(cameraSerial))
    );
    if (thermoCameraStatus !== 1) {
      releaseMountLock();
      notifyError(
        `Error al montar: Prueba de Cámaras de la unidad CDU TFS con serial ${cameraSerial} no aprobada`
      );
      logEvent(
        `Componente RECHAZADO: Unidad CDU TFS con serial ${cameraSerial} no aprobada:\n${pending.data.condenser}`
      );
      return;
    }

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
      logEvent(
        "Montaje ABORTADO — el serial ya estaba montado al momento de enviar: " +
          pending.data.condenser
      );
      return;
    }

    inFlightSerialsRef.current.add(serialToMount);
    releaseMountLock();
    logEvent(
      "Validación de genealogía completa (todo OK). Montando componente: " +
        pending.data.condenser
    );

    const mountResult = await Promise.resolve(
      dispatch(mountComponent(pending.data))
    );
    dispatch(getMetadataFromOrder(pending.condenserMaterial));

    if (!mountResult?.mounted) {
      if (!mountResult?.duplicate) {
        inFlightSerialsRef.current.delete(serialToMount);
      }
      logEvent(
        "Montaje NO confirmado por el servidor (" +
          (mountResult?.duplicate ? "duplicado" : "error") +
          "): " +
          pending.data.condenser
      );
    }
  };

  const handleNotify = async () => {
    setHasProcessed(true);
    const result = await dispatch(
      processInSAP(orderSelected, palletSelected, componentsList, effectiveOrder)
    );
    if (result?.success) {
      logEvent("Pallet procesado en SAP. Limpiando vista para el siguiente.");
      handleNew();
    } else {
      setHasProcessed(false);
    }
  };

  return {
    // Datos Redux y derivados
    testResultsList,
    globalStatus,
    serviceStatuses,
    orderSelected,
    metadata,
    paletizationLog,
    palletSelected,
    componentsList,
    isLoading,
    effectiveOrder,
    hasPallet,
    expectedProductCode,
    // Estado del flujo
    barcodePallet,
    barcodeProduct,
    hasProcessed,
    palletProductValidated,
    // Acciones
    handleNew,
    handleNotify,
    handleInspectionComplete,
    // Estado y handlers de modales
    modals: {
      mismatch: {
        open: mismatchOpen,
        onClose: () => setMismatchOpen(false),
        info: mismatchInfo,
      },
      palletProductMismatch: {
        open: palletProductMismatchOpen,
        onClose: () => setPalletProductMismatchOpen(false),
        info: palletProductMismatchInfo,
      },
      duplicate: {
        open: duplicateOpen,
        onClose: () => setDuplicateOpen(false),
        info: duplicateInfo,
      },
      qrValidation: {
        state: qrValidationModal,
        onClose: () =>
          setQrValidationModal((prev) => ({ ...prev, open: false })),
      },
      testErrors: {
        open: infoModalOpen,
        setOpen: setInfoModalOpen,
      },
    },
  };
}
