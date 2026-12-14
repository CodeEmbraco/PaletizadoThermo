// Base de datos en memoria para Modo Developer.
// Permite probar el ciclo completo (órdenes, creación/reanudación de pallets,
// montaje/desmontaje, validación de duplicados, genealogía, pruebas, logs,
// reproceso en SAP y descarga de reportes) sin tocar ningún servidor real.

import { WORKSTATION } from "../config/api";

const MATERIAL_CATALOG = {
  "515380130": {
    model: "CDU-THERMO-TFS-130",
    voltage: "230V / 60Hz",
    refrigerant: "R290",
    phases: "1~",
    palletAmount: 4,
    compressorMaterial: "000000000513805037",
  },
  "515380100": {
    model: "CDU-THERMO-TFS-100",
    voltage: "115V / 60Hz",
    refrigerant: "R290",
    phases: "1~",
    palletAmount: 4,
    compressorMaterial: "000000000513805038",
  },
};

function createInitialOrders() {
  const today = new Date().toISOString().slice(0, 10);
  return [
    {
      id: 1001,
      aufnr: "000100954201",
      arbpl: WORKSTATION,
      matnr: "000000000515380130",
      qtdpl: 40,
      qtdpr: 12,
      gstrp: today,
      components: [{ matnr: "000000000513805037" }],
    },
    {
      id: 1002,
      aufnr: "000100954202",
      arbpl: WORKSTATION,
      matnr: "000000000515380100",
      qtdpl: 24,
      qtdpr: 4,
      gstrp: today,
      components: [{ matnr: "000000000513805038" }],
    },
    {
      id: 1003,
      aufnr: "000100954203",
      arbpl: WORKSTATION,
      matnr: "000000000515380130",
      qtdpl: 16,
      qtdpr: 0,
      gstrp: today,
      components: [{ matnr: "000000000513805037" }],
    },
    // Orden de otra estación para comprobar que el filtro por WORKSTATION funciona.
    {
      id: 1004,
      aufnr: "000100999999",
      arbpl: "MXSG999",
      matnr: "000000000515380130",
      qtdpl: 10,
      qtdpr: 0,
      gstrp: today,
      components: [{ matnr: "000000000513805037" }],
    },
  ];
}

function createInitialPallets() {
  const now = new Date();
  const isoMinus = (hours) =>
    new Date(now.getTime() - hours * 3600 * 1000).toISOString();

  return [
    {
      id: 501,
      workstation: WORKSTATION,
      order: "000100954201",
      identifier: "PLT26CLOSED",
      product: "515380130",
      quantity: 4,
      datetime_created: isoMinus(5),
      send_to_sap: true,
      sap_attempted: true,
      sap_success: true,
      sap_status: "Process Notification executed successfully",
      components: [
        {
          id: 9001,
          pallet_id: "PLT26CLOSED",
          condenser_unit_serial: "51538013026CL0001",
          condenser_material_code: "515380130",
          compressor_unit_serial: "-",
          compressor_material_code: "000000000513805037",
          material_type: "-",
          send_to_sap: true,
          sap_status: "OK",
          created_at: isoMinus(5),
        },
        {
          id: 9002,
          pallet_id: "PLT26CLOSED",
          condenser_unit_serial: "51538013026CL0002",
          condenser_material_code: "515380130",
          compressor_unit_serial: "-",
          compressor_material_code: "000000000513805037",
          material_type: "-",
          send_to_sap: true,
          sap_status: "OK",
          created_at: isoMinus(5),
        },
        {
          id: 9003,
          pallet_id: "PLT26CLOSED",
          condenser_unit_serial: "51538013026CL0003",
          condenser_material_code: "515380130",
          compressor_unit_serial: "-",
          compressor_material_code: "000000000513805037",
          material_type: "-",
          send_to_sap: true,
          sap_status: "OK",
          created_at: isoMinus(5),
        },
        {
          id: 9004,
          pallet_id: "PLT26CLOSED",
          condenser_unit_serial: "51538013026CL0004",
          condenser_material_code: "515380130",
          compressor_unit_serial: "-",
          compressor_material_code: "000000000513805037",
          material_type: "-",
          send_to_sap: true,
          sap_status: "OK",
          created_at: isoMinus(5),
        },
      ],
    },
    {
      id: 502,
      workstation: WORKSTATION,
      order: "000100954201",
      identifier: "PLT26SAPERR",
      product: "515380130",
      quantity: 4,
      datetime_created: isoMinus(2),
      send_to_sap: false,
      sap_attempted: true,
      sap_success: false,
      sap_status: "Error SAP: Orden bloqueada temporalmente",
      components: [
        {
          id: 9005,
          pallet_id: "PLT26SAPERR",
          condenser_unit_serial: "51538013026ER0001",
          condenser_material_code: "515380130",
          compressor_unit_serial: "-",
          compressor_material_code: "000000000513805037",
          material_type: "-",
          send_to_sap: false,
          sap_status: "ERROR",
          created_at: isoMinus(2),
        },
        {
          id: 9006,
          pallet_id: "PLT26SAPERR",
          condenser_unit_serial: "51538013026ER0002",
          condenser_material_code: "515380130",
          compressor_unit_serial: "-",
          compressor_material_code: "000000000513805037",
          material_type: "-",
          send_to_sap: false,
          sap_status: "ERROR",
          created_at: isoMinus(2),
        },
        {
          id: 9007,
          pallet_id: "PLT26SAPERR",
          condenser_unit_serial: "51538013026ER0003",
          condenser_material_code: "515380130",
          compressor_unit_serial: "-",
          compressor_material_code: "000000000513805037",
          material_type: "-",
          send_to_sap: false,
          sap_status: "ERROR",
          created_at: isoMinus(2),
        },
        {
          id: 9008,
          pallet_id: "PLT26SAPERR",
          condenser_unit_serial: "51538013026ER0004",
          condenser_material_code: "515380130",
          compressor_unit_serial: "-",
          compressor_material_code: "000000000513805037",
          material_type: "-",
          send_to_sap: false,
          sap_status: "ERROR",
          created_at: isoMinus(2),
        },
      ],
    },
    {
      id: 503,
      workstation: WORKSTATION,
      order: "000100954202",
      identifier: "PLT26OPEN01",
      product: "515380100",
      quantity: 4,
      datetime_created: isoMinus(1),
      send_to_sap: false,
      sap_attempted: false,
      sap_success: false,
      sap_status: "",
      components: [
        {
          id: 9009,
          pallet_id: "PLT26OPEN01",
          condenser_unit_serial: "51538010026OP0001",
          condenser_material_code: "515380100",
          compressor_unit_serial: "-",
          compressor_material_code: "000000000513805038",
          material_type: "-",
          send_to_sap: false,
          sap_status: "",
          created_at: isoMinus(1),
        },
        {
          id: 9010,
          pallet_id: "PLT26OPEN01",
          condenser_unit_serial: "51538010026OP0002",
          condenser_material_code: "515380100",
          compressor_unit_serial: "-",
          compressor_material_code: "000000000513805038",
          material_type: "-",
          send_to_sap: false,
          sap_status: "",
          created_at: isoMinus(1),
        },
      ],
    },
  ];
}

let db = {
  orders: createInitialOrders(),
  pallets: createInitialPallets(),
  genealogyComponents: [],
  nextPalletId: 504,
  nextComponentId: 9100,
  lastPrintedZpl: null,
};

export function resetMockDatabase() {
  db = {
    orders: createInitialOrders(),
    pallets: createInitialPallets(),
    genealogyComponents: [],
    nextPalletId: 504,
    nextComponentId: 9100,
    lastPrintedZpl: null,
  };
}

export function getMockOrders() {
  return db.orders.map((o) => ({ ...o }));
}

export function getMockMaterialMetadata(idMaterial) {
  const cleanId = String(idMaterial || "515380130").slice(-9);
  const info = MATERIAL_CATALOG[cleanId] || MATERIAL_CATALOG["515380130"];
  return [
    { ID_MATERIAL: cleanId, ID_CARACTMATERIAL: 185, DE_VALORCARACTMAT: info.palletAmount },
    { ID_MATERIAL: cleanId, ID_CARACTMATERIAL: 299, DE_VALORCARACTMAT: info.model },
    { ID_MATERIAL: cleanId, ID_CARACTMATERIAL: 181, DE_VALORCARACTMAT: info.voltage },
    { ID_MATERIAL: cleanId, ID_CARACTMATERIAL: 3, DE_VALORCARACTMAT: info.refrigerant },
    { ID_MATERIAL: cleanId, ID_CARACTMATERIAL: 118, DE_VALORCARACTMAT: info.phases },
    { ID_MATERIAL: cleanId, ID_CARACTMATERIAL: 119, DE_VALORCARACTMAT: "1/2 HP" },
    { ID_MATERIAL: cleanId, ID_CARACTMATERIAL: 4, DE_VALORCARACTMAT: "18.5" },
    { ID_MATERIAL: cleanId, ID_CARACTMATERIAL: 120, DE_VALORCARACTMAT: "No Oil Charged" },
  ];
}

export function getMockPalletSeries(aufnr, matnr) {
  const cleanId = String(matnr || "515380130").slice(-9);
  const info = MATERIAL_CATALOG[cleanId] || MATERIAL_CATALOG["515380130"];
  const headerObj = {
    order: aufnr,
    material: cleanId,
    pallet: {
      from: 1,
      to: info.palletAmount,
    },
  };
  return {
    EJsonHeader: JSON.stringify(headerObj),
  };
}

function serializePalletSummary(pallet) {
  const { components, ...rest } = pallet;
  return { ...rest };
}

export function createOrGetMockPallet(payload) {
  const identifier = String(payload?.identifier || "").trim().toUpperCase();
  const existing = db.pallets.find((p) => p.identifier === identifier);
  if (existing) {
    return {
      status: 200,
      data: serializePalletSummary(existing),
    };
  }

  const cleanProduct = String(payload?.product || "515380130").slice(-9);
  const catalogInfo = MATERIAL_CATALOG[cleanProduct] || MATERIAL_CATALOG["515380130"];
  const created = {
    id: db.nextPalletId++,
    workstation: payload?.workstation || WORKSTATION,
    order: payload?.order || "000100954201",
    identifier,
    product: cleanProduct,
    quantity: Number(payload?.quantity) > 0 ? Number(payload.quantity) : catalogInfo.palletAmount,
    datetime_created: new Date().toISOString(),
    send_to_sap: false,
    sap_attempted: false,
    sap_success: false,
    sap_status: "",
    components: [],
  };
  db.pallets.unshift(created);
  return {
    status: 201,
    data: serializePalletSummary(created),
  };
}

export function getMockPalletComponents(palletIdentifier) {
  const target = String(palletIdentifier || "").trim().toUpperCase();
  const pallet = db.pallets.find((p) => p.identifier === target);
  return pallet ? pallet.components.map((c) => ({ ...c })) : [];
}

export function mountMockComponent(palletIdentifier, payload) {
  const target = String(palletIdentifier || "").trim().toUpperCase();
  const pallet = db.pallets.find((p) => p.identifier === target);
  if (!pallet) {
    return { status: 404, data: { msg: "Pallet no encontrado (mock)" } };
  }

  const normalizedNew = String(payload?.condenser_unit_serial || "")
    .replace(/\s+/g, "")
    .toUpperCase();

  const alreadyExists = db.pallets.some((p) =>
    p.components.some(
      (c) =>
        String(c.condenser_unit_serial || "")
          .replace(/\s+/g, "")
          .toUpperCase() === normalizedNew
    )
  );

  if (alreadyExists) {
    return {
      status: 400,
      data: { msg: "El serial ya fue montado anteriormente (mock)" },
    };
  }

  const newComp = {
    id: db.nextComponentId++,
    pallet_id: pallet.identifier,
    condenser_unit_serial: payload.condenser_unit_serial,
    condenser_material_code: payload.condenser_material_code,
    compressor_unit_serial: payload.compressor_unit_serial || "-",
    compressor_material_code: payload.compressor_material_code || "-",
    material_type: payload.material_type || "-",
    send_to_sap: false,
    sap_status: "",
    created_at: new Date().toISOString(),
  };

  pallet.components.push(newComp);
  return { status: 201, data: { ...newComp } };
}

export function dismountMockComponent(palletIdentifier, componentId) {
  const target = String(palletIdentifier || "").trim().toUpperCase();
  const pallet = db.pallets.find((p) => p.identifier === target);
  if (!pallet) {
    return { status: 404, data: { msg: "Pallet no encontrado (mock)" } };
  }
  const numericId = Number(componentId);
  pallet.components = pallet.components.filter((c) => c.id !== numericId);
  return { status: 204, data: null };
}

export function notifyMockSap(payload, scenario = "ok") {
  const target = String(payload?.ICharg || "").trim().toUpperCase();
  const pallet = db.pallets.find((p) => p.identifier === target);

  if (scenario === "error") {
    if (pallet) {
      pallet.sap_attempted = true;
      pallet.sap_success = false;
      pallet.sap_status = "Error simulado de SAP: Orden bloqueada (Dev Mode)";
    }
    return {
      status: 200,
      data: {
        EMessage: "Error simulado de SAP: Orden bloqueada (Dev Mode)",
      },
    };
  }

  if (pallet) {
    pallet.sap_attempted = true;
    pallet.sap_success = true;
    pallet.send_to_sap = true;
    pallet.quantity = Math.max(pallet.quantity, pallet.components.length);
    pallet.sap_status = "Process Notification executed successfully";
    pallet.components = pallet.components.map((c) => ({
      ...c,
      send_to_sap: true,
      sap_status: "OK",
    }));
  }

  return {
    status: 200,
    data: {
      EMessage: "Process Notification executed successfully",
    },
  };
}

export function reprocessMockPallet(payload, scenario = "ok") {
  const target = String(payload?.pallet || "").trim().toUpperCase();
  const pallet = db.pallets.find((p) => p.identifier === target);

  if (scenario === "error") {
    if (pallet) {
      pallet.sap_status = "Error simulado al reprocesar en SAP (Dev Mode)";
    }
    return {
      status: 200,
      data: {
        EMessage: "Error simulado al reprocesar en SAP (Dev Mode)",
      },
    };
  }

  if (pallet) {
    pallet.sap_attempted = true;
    pallet.sap_success = true;
    pallet.send_to_sap = true;
    pallet.sap_status = "Process Notification executed successfully";
    pallet.components = pallet.components.map((c) => ({
      ...c,
      send_to_sap: true,
      sap_status: "OK",
    }));
  }

  return {
    status: 200,
    data: {
      EMessage: "Process Notification executed successfully",
    },
  };
}

export function getMockLogs({ page = 1, pageSize = 10, workstation, sapSuccess } = {}) {
  let filtered = db.pallets;
  if (workstation) {
    filtered = filtered.filter((p) => p.workstation === workstation);
  }
  if (sapSuccess === "true" || sapSuccess === true) {
    filtered = filtered.filter((p) => p.sap_success === true);
  } else if (sapSuccess === "false" || sapSuccess === false) {
    filtered = filtered.filter((p) => p.sap_success === false);
  }

  const total = filtered.length;
  const start = (Math.max(1, Number(page)) - 1) * Number(pageSize);
  const slice = filtered.slice(start, start + Number(pageSize));

  return {
    count: total,
    results: {
      pallets: slice.map((p) => ({
        pallet: serializePalletSummary(p),
        mounted_components_count: p.components.length,
        mounted_components: p.components.map((c) => ({ ...c })),
      })),
    },
  };
}

export function getMockReport({ dateFrom, dateTo, pallet, serial } = {}) {
  const rows = [];
  db.pallets.forEach((p) => {
    p.components.forEach((c, idx) => {
      const createdDate = (c.created_at || p.datetime_created || new Date().toISOString()).slice(
        0,
        10
      );
      const createdTime = (c.created_at || p.datetime_created || new Date().toISOString()).slice(
        11,
        19
      );

      if (pallet && !p.identifier.toUpperCase().includes(pallet.toUpperCase())) {
        return;
      }
      if (
        serial &&
        !String(c.condenser_unit_serial)
          .toUpperCase()
          .includes(serial.toUpperCase())
      ) {
        return;
      }
      if (dateFrom && createdDate < dateFrom) return;
      if (dateTo && createdDate > dateTo) return;

      rows.push({
        pallet: p.identifier,
        condenser_unit_serial: c.condenser_unit_serial,
        paletization_date: createdDate,
        paletization_time: createdTime,
        test: {
          result_id: 70000 + c.id + idx,
          start_time: `${createdDate}T${createdTime}`,
          end_time: `${createdDate}T${createdTime}`,
          barcode: c.condenser_unit_serial,
          unit_id: `UNIT-${c.id}`,
          device_id: "PLIS-DEV-01",
          status: "PASS",
        },
      });
    });
  });

  return { results: rows };
}

export function buildMockQrGenealogy(serialNo, scenario = "ok", partNumberHint = "515380130") {
  // Asegurar que SN tenga exactamente 8 caracteres para cumplir PN(9)+SN(8) = 17
  const rawSn = String(serialNo || "26DEV001")
    .replace(/\s+/g, "")
    .toUpperCase();
  const sn8 = rawSn.slice(-8).padStart(8, "0");
  const pn9 = String(partNumberHint || "515380130").slice(-9).padStart(9, "5");
  const suffix4 = sn8.slice(-4);

  const baseLines = [
    `CDUAssembly PN: ${pn9}`,
    `CDUAssembly SN: ${sn8}`,
    `CompressorSTG1 PN: 513805037...L`,
    `CompressorSTG1 SN: 26C1${suffix4}`,
    `CompressorSTG2 PN: 513805037...L`,
    `CompressorSTG2 SN: 26C2${suffix4}`,
    `Inverter1 PN: 519001100`,
    `Inverter1 SN: INV260000000001${suffix4}`,
    `Inverter2 PN: 519001100`,
    `Inverter2 SN: INV260000000002${suffix4}`,
    `Fan PN: 519002200`,
    `Fan SN: FAN2600000001${suffix4}`,
    `Captube PN: 519003300`,
    `Captube SN: 26CP${suffix4}`,
    `CE PN: 519004400`,
    `CE SN: 26CE${suffix4}`,
    "Captube Back Pressure: 12.40",
    "Captube Flow: 4.18",
    "Captube Length: 1200",
  ];

  if (scenario === "length_error") {
    // Fan SN con 14 caracteres en lugar de 17
    return baseLines.map((line) =>
      line.startsWith("Fan SN:") ? `Fan SN: FANSHORT${suffix4}` : line
    );
  }

  if (scenario === "missing_component") {
    // Omite CompressorSTG2 para fallar el Quota Check (1/2)
    return baseLines.filter((line) => !line.startsWith("CompressorSTG2"));
  }

  if (scenario === "duplicate_sn") {
    // Repite el SN de Inverter1 en Inverter2 para fallar Integridad de Identidad
    return baseLines.map((line) =>
      line.startsWith("Inverter2 SN:")
        ? `Inverter2 SN: INV260000000001${suffix4}`
        : line
    );
  }

  return baseLines;
}

export function getMockTestResult(service, barcode, scenario = "ok") {
  if (scenario === "missing") {
    return { global_status: 0, results: [] };
  }

  if (service === "plis") {
    if (scenario === "fail") {
      return {
        global_status: 0,
        results: [
          {
            label: "PLIS - Hipot Test",
            description: `Fallo de aislamiento en ${barcode} (Simulado)`,
            status: "skipped",
          },
          {
            label: "PLIS - Ground Continuity",
            description: "0.04 Ohm — PASS",
            status: "completed",
          },
        ],
      };
    }
    return {
      global_status: 1,
      results: [
        {
          label: "PLIS - Hipot Test",
          description: "1500V / 0.12mA — PASS",
          status: "completed",
        },
        {
          label: "PLIS - Ground Continuity",
          description: "0.04 Ohm — PASS",
          status: "completed",
        },
        {
          label: "PLIS - Leakage Current",
          description: "0.21mA — PASS",
          status: "completed",
        },
      ],
    };
  }

  if (service === "daqsys") {
    if (scenario === "fail") {
      return {
        global_status: 0,
        results: [
          {
            label: "DAQSYS - Vacuum Test",
            description: `Fuga detectada en ${barcode} (Simulado)`,
            status: "skipped",
          },
        ],
      };
    }
    return {
      global_status: 1,
      results: [
        {
          label: "DAQSYS - Vacuum Test",
          description: "0.18 Torr — PASS",
          status: "completed",
        },
        {
          label: "DAQSYS - Refrigerant Charge",
          description: "145g R290 — PASS",
          status: "completed",
        },
      ],
    };
  }

  if (service === "ecmfan") {
    if (scenario === "fail") {
      return {
        global_status: 0,
        results: [
          {
            label: "ECMFAN - Torque",
            description: `Torque fuera de especificación en ${barcode} (Simulado)`,
            status: "skipped",
          },
        ],
      };
    }
    return {
      global_status: 1,
      results: [
        {
          label: "ECMFAN - Torque",
          description: "2.40 Nm — PASS",
          status: "completed",
        },
      ],
    };
  }

  if (service === "thermoCamera") {
    if (scenario === "fail") {
      return {
        global_status: 0,
        results: [
          {
            label: "Thermo Camera CDU",
            description: `Defecto visual detectado en ${barcode || "CDU"} (Simulado)`,
            status: "skipped",
          },
        ],
      };
    }
    return {
      global_status: 1,
      results: [
        {
          label: "Thermo Camera CDU",
          description: "Inspección de cámara aprobada — PASS",
          status: "completed",
        },
      ],
    };
  }

  return { global_status: 1, results: [] };
}

export function getMockGenealogyCount(order) {
  const count = db.genealogyComponents.filter((c) => c.order === order).length;
  return { total: count };
}

export function getMockGenealogyList(order) {
  return db.genealogyComponents.filter((c) => c.order === order);
}

export function addMockGenealogyComponent(payload) {
  const exists = db.genealogyComponents.some(
    (c) => c.condenser_unit_serial === payload?.condenser_unit_serial
  );
  if (exists) {
    return { status: 400, data: { msg: "Duplicado (mock)" } };
  }
  const item = { id: db.nextComponentId++, ...payload };
  db.genealogyComponents.push(item);
  return { status: 201, data: item };
}

export function setLastPrintedZpl(zpl) {
  db.lastPrintedZpl = zpl;
}

export function getLastPrintedZpl() {
  return db.lastPrintedZpl;
}
