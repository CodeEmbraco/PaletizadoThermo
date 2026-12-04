import { createSlice } from "@reduxjs/toolkit";
import axios from "axios";
import {
  notifyErrorInSAP,
  notifyGenealogyNotFound,
  notifyProductAlreadyMounted,
  notifyProductMounted,
  notifyProductUnmounted,
  notifyProductsJoined,
  notifySuccesInSAP,
  notifyError,
} from "../../partials/paletization/Toasts";
import { tailwindConfig } from "../../utils/Utils";
import { endpointsCodes } from "./endpointCodes";
import { addEventToPaletizationLog } from "./eventsLogSlice";

const initialState = {
  pallet: {},
  components: [],
  notFound: { code: null, msg: "", state: false },
  componentsJoined: false,
  genealogyData: {},
  loadingProcessInSap: false,
  componentsCount: 0,
  componentsInOrderList: [],
  logs: [],
  chartDataOrderProgress: {
    labels: [""],
    datasets: [
      // Blue bars
      {
        label: "Planeado",
        data: [0],
        backgroundColor: tailwindConfig().theme.colors.blue[500],
        hoverBackgroundColor: tailwindConfig().theme.colors.indigo[600],
        categoryPercentage: 0.66,
      },
      // Light blue bars
      {
        label: "Apuntado",
        data: [0],
        backgroundColor: tailwindConfig().theme.colors.sky[400],
        hoverBackgroundColor: tailwindConfig().theme.colors.sky[500],
        categoryPercentage: 0.66,
      },
      {
        label: "Realizado",
        data: [0],
        backgroundColor: "#009B4A",
        hoverBackgroundColor: "#009B4A",
        categoryPercentage: 0.66,
      },
    ],
  },
};

const palletsSlice = createSlice({
  initialState,
  name: "pallets",
  extraReducers: (builder) => {},
  reducers: {
    setPallet: (state, action) => {
      state.pallet = action.payload;
    },
    setComponents: (state, action) => {
      state.components = action.payload;
    },
    setNotFound: (state, action) => {
      state.notFound = action.payload;
    },
    setLogs: (state, action) => {
      state.logs = action.payload;
    },
    unmountComponent: (state, action) => {
      const targetComponent = action.payload;
      state.components = state.components.filter(
        (item) => item.id !== targetComponent.id
      );
    },
    setComponentsJoined: (state, action) => {
      state.componentsJoined = action.payload;
    },
    setGenealogyData: (state, action) => {
      state.genealogyData = action.payload;
    },
    setLoadingProcessInSap: (state, action) => {
      state.loadingProcessInSap = action.payload;
    },
    setComponentsCount: (state, action) => {
      state.componentsCount = action.payload;
    },
    setComponentsInOrderList: (state, action) => {
      state.componentsInOrderList = action.payload;
    },
    setChartDataOrderProgress: (state, action) => {
      state.chartDataOrderProgress = action.payload;
    },
  },
});

export const {
  setPallet,
  setComponents,
  setNotFound,
  setLogs,
  unmountComponent,
  setComponentsJoined,
  setGenealogyData,
  setLoadingProcessInSap,
  setComponentsCount,
  setComponentsInOrderList,
  setChartDataOrderProgress,
} = palletsSlice.actions;

export const selectPallet = (state) => state.pallets.pallet;

export const selectComponents = (state) => state.pallets.components;

export const selectComponentsJoined = (state) => state.pallets.componentsJoined;

export const selectGenealogyData = (state) => state.pallets.genealogyData;

export const selectLoadingProcessInSap = (state) =>
  state.pallets.loadingProcessInSap;

export const selectComponentsCount = (state) => state.pallets.componentsCount;

export const selectComponentsInOrderList = (state) =>
  state.pallets.componentsInOrderList;

export const selectChartDataOrderProgress = (state) =>
  state.pallets.chartDataOrderProgress;

export const selectLogs = (state) => state.pallets.logs;

export default palletsSlice.reducer;

export const joinComponents = (payload) => (dispatch) => {
  axios
    .post(`http://10.13.225.20:8002/api/v1/genealogy/component/`, payload)
    .then((response) => {
      if (response.status === 201) {
        notifyProductsJoined(payload.condenser_unit_serial);
        dispatch(setComponentsJoined(true));
        dispatch(countComponentsJoinedInOrder(payload.order));
        dispatch(componentsInOrderList(payload.order));
      } else {
        notifyError("El componente con este compresor/condensador ya ha sido escaneado.");
      }
    })
    .catch((error) => {
      notifyError("El componente con este compresor/condensador ya ha sido escaneado.");
      console.log(error?.response?.status);
    });
};

export const countComponentsJoinedInOrder = (order) => (dispatch) => {
  axios
    .get(
      `http://10.13.225.20:8002/api/v1/genealogy/component/?order=${order}&mode=count`
    )
    .then((response) => {
      if (response.status === 200) {
        console.log(response.data.total);

        if ("total" in response.data) {
          dispatch(setComponentsCount(response.data.total));
        }
      }
    })
    .catch((error) => {
      const status = error?.response?.status;
      if (status === 404) {
      } else if (status === 400) {
      }
      console.log(status);
      // Manejo de errores, si es necesario
    });
};

export const componentsInOrderList = (order) => (dispatch) => {
  axios
    .get(
      `http://10.13.225.20:8002/api/v1/genealogy/component/?order=${order}&mode=list`
    )
    .then((response) => {
      if (response.status === 200) {
        console.log(response.data);

        if (response.data.length > 0) {
          dispatch(setComponentsInOrderList(response.data));
        }
      }
    })
    .catch((error) => {
      const status = error?.response?.status;
      if (status === 404) {
      } else if (status === 400) {
      }
      console.log(status);
      // Manejo de errores, si es necesario
    });
};

export const getCompressor = (condenserSerial) => async (dispatch) => {
  try {
    console.log("Validando condenser serial");
    const response = await axios.get(
      `http://10.13.225.20:8002/api/v1/genealogy/component/?condenser_unit_serial=${condenserSerial}`
    );
    if (response.status === 200) {
      // dispatch(setGenealogyData(response.data));
      // dispatch(setComponentsJoined(true));
      return response.data;
    } else if (response.status === 404) {
      console.log("No se encontró genealogía");
      notifyGenealogyNotFound(condenserSerial);
    }
  } catch (error) {
    console.log("Error al obtener la genealogía", error);
    notifyGenealogyNotFound(condenserSerial);
    // Manejo de errores, si es necesario
  }
};

export const createPallet =
  (order, barcode, product, quantity) => (dispatch) => {
    const palletData = {
      workstation: "MXSG002",
      order: order,
      identifier: barcode,
      product: product,
      quantity: 0,
    };
    axios
      .post("http://10.13.225.20:8002/api/v1/paletization/pallets/", palletData)
      .then((response) => {
        if (response.status === 201) {
          console.log("Pallet creado con éxito:", response.data);

          dispatch(setPallet(response.data));
        } else if (response.status === 200) {
          console.log("Se encontró registro de Pallet:", response.data);
          dispatch(setPallet(response.data));
          const palletIdentifier = response.data.identifier;
          console.log(palletIdentifier);
          dispatch(getAllComponents(palletIdentifier));
        }
      })
      .catch((error) => endpointsCodes(error, dispatch, setNotFound));
  };

export const getAllComponents = (palletIdentifier) => (dispatch) => {
  //dispatch(setLoading(true));
  // const startFetchOrders = {
  //   text: 'Obteniendo órdenes desde SAP',
  //   timestamp: new Date().toISOString(),
  // };
  // dispatch(addEvent(startFetchOrders));
  axios
    .get(
      `http://10.13.225.20:8002/api/v1/paletization/pallets/${palletIdentifier}/components/`
    )
    .then((response) => {
      if (response.status === 200) {
        //dispatch(setLoading(false));
        console.log(response.data);
        dispatch(setComponents(response.data));
      }
    })
    .catch((error) => endpointsCodes(error, dispatch, setNotFound));
};

export const mountComponent = (payload) => (dispatch) => {
  const palletId = payload.palette;
  const data = {
    pallet_id: payload.palette,
    condenser_unit_serial: payload.condenser,
    condenser_material_code: payload.condenserMaterial,
    compressor_unit_serial: payload.compressor,
    compressor_material_code: payload.compressorMaterial,
    material_type: "-",
  };
  console.log("Montando componente + ", data);
  // Devuelve el resultado del montaje para que la vista sepa si la pieza quedó
  // realmente registrada: si el POST falla, el serial debe dejar de contar como
  // montado o el operador no podría volver a escanearlo.
  return axios
    .post(
      `http://10.13.225.20:8002/api/v1/paletization/pallets/${palletId}/components/add/`,
      data
    )
    .then((response) => {
      console.log(response.status);
      console.log("MANDANDO A ACTUALIZAR LOS COMPONENTS");
      if (response.status === 201) {
        notifyProductMounted(payload.condenser);
        dispatch(getAllComponents(palletId));
        return { mounted: true, duplicate: false };
      }
      if (response.status === 400) {
        console.log(response.status);
        notifyProductAlreadyMounted();
        return { mounted: false, duplicate: true };
      }
      console.log(response.status);
      notifyError("Hubo un error al montar el componente.");
      return { mounted: false, duplicate: false };
    })
    .catch((error) => {
      // Manejo de errores, si es necesario
      console.log(error);
      // El backend responde 400 cuando el serial ya está montado. Es la última
      // barrera contra duplicados, así que se refleja tal cual en la vista.
      if (error?.response?.status === 400) {
        notifyProductAlreadyMounted();
        return { mounted: false, duplicate: true };
      }
      notifyError("Hubo un error al montar el componente.");
      return { mounted: false, duplicate: false };
    });
};

export const unmountComponentAPI =
  (palletIdentifier, component) => (dispatch) => {
    // Realiza una solicitud DELETE para desmontar el componente
    axios
      .delete(
        `http://10.13.225.20:8002/api/v1/paletization/pallets/${palletIdentifier}/components/${component.id}/dismount/`
      )
      .then((response) => {
        if (response.status === 204) {
          notifyProductUnmounted(
            component.condUnitSerial ||
              component.condenser_unit_serial ||
              component.compUnitSerial
          );
          // La solicitud DELETE se completó con éxito (código de estado 204)
          // Actualiza la lista de componentes
          dispatch(getAllComponents(palletIdentifier));
        }
      })
      .catch((error) => {
        // Maneja los errores, como lo hiciste anteriormente
        endpointsCodes(error, dispatch, setNotFound);
      });
  };

export const getLogs = () => (dispatch) => {
  //dispatch(setLoading(true));
  // const startFetchOrders = {
  //   text: 'Obteniendo órdenes desde SAP',
  //   timestamp: new Date().toISOString(),
  // };
  // dispatch(addEvent(startFetchOrders));
  axios
    .get(
      `http://10.13.225.20:8002/api/v1/paletization/logs/?workstation=MXSG002&page=1&page_size=10`
    )
    .then((response) => {
      if (response.status === 200) {
        //dispatch(setLoading(false));
        console.log(response.data);
        dispatch(setLogs(response.data));
        //console.log(response.data.global_status);
        //dispatch(setGlobalStatus(response.data.global_status));
      }
    })
    .catch((error) => endpointsCodes(error, dispatch, setNotFound));
};

export const reprocessPallet = (palletIdentifier, qty, orderNumber) => (dispatch) => {
  console.log("Empezando a reprocesar el pallet");
  dispatch(setLoadingProcessInSap(true));
  const data = {
    pallet: palletIdentifier,
    qty: qty,
    interface: "6",
  };
  console.log(data);
  return axios
    .post(`http://10.13.225.20:8002/api/v1/paletization/reprocess/`, data)
    .then((response) => {
      dispatch(setLoadingProcessInSap(false));
      if (response.status === 200) {
        console.log(response.data);
        if (
          response.data?.EMessage ===
          "Process Notification executed successfully"
        ) {
          console.log("Notificación exitosa");
          notifySuccesInSAP(palletIdentifier, response.data.EMessage);
          const palletHasBeenNotified = {
            text: "Pallet notificado: " + palletIdentifier,
            timestamp: new Date().toISOString(),
          };
          dispatch(addEventToPaletizationLog(palletHasBeenNotified));
          return { success: true };
        } else {
          console.log("Error!");
          console.log(response.data?.EMessage);
          notifyErrorInSAP(
            palletIdentifier,
            response.data?.EMessage || "Error al reprocesar el pallet"
          );
          return { success: false };
        }
      }
      return { success: false };
    })
    .catch((error) => {
      dispatch(setLoadingProcessInSap(false));
      endpointsCodes(error, dispatch, setNotFound);
      notifyErrorInSAP(palletIdentifier, error?.message || "Error de conexión");
      return { success: false };
    });
};

export const processInSAP =
  (orderSelected, pallet, components, effectiveOrder) => (dispatch) => {
    dispatch(setLoadingProcessInSap(true));
    const currentDatetime = new Date();
    const year = currentDatetime.getFullYear();
    const month = String(currentDatetime.getMonth() + 1).padStart(2, "0");
    const day = String(currentDatetime.getDate()).padStart(2, "0");
    const currentDate = `${year}-${month}-${day}`;
    const currentTime = currentDatetime.toLocaleTimeString("en-US", {
      hour12: false,
    });
    const ItJsonInst = components
      .filter((component) => !component.send_to_sap)
      .map((component) => ({
        // Sernr ejemplo: 26011208145580578A 0100490
        // Tomaremos los ultimos 8, quitandole el espacio. Resultado final: A0100490
        sernr: component.condenser_unit_serial.replace(/\s+/g, "").slice(-18),
        //serfi: component.condenser_unit_serial.slice(-9).replace(" ", ""),
        matnr: orderSelected.matnr.slice(-9),
        //matfi: component.compressor_material_code,
        //tipo: "S", // Temporalmente deshabilitado.
        // Sernr ejemplo: 26042008432380758A 100284
        full_serial: component.condenser_unit_serial.replace(/\s+/g, "").slice(-18),
      }));
    const xmlData = {
      IArbpl: "MXSG002",
      IAufnr: effectiveOrder,
      IMatnrDestino: orderSelected.matnr.slice(-9),
      ICharg: pallet.identifier,
      IDataProd: currentDate,
      IHoraProd: currentTime,
      IQuantProd: ItJsonInst.length,
      INumin: "6",
      ItJsonInst: ItJsonInst,
    };
    console.log(xmlData);

    return axios
      .post(
        `http://10.13.225.20:8002/api/v1/paletization/pallets/sap/notifiy/`,
        xmlData
      )
      .then((response) => {
        console.log("MANDANDO A NOTIFICAR A SAP");
        dispatch(setLoadingProcessInSap(false));
        if (response.status === 200) {
          console.log(response.data);
          if (
            response.data?.EMessage ===
            "Process Notification executed successfully"
          ) {
            console.log("Notificación exitosa");
            notifySuccesInSAP(xmlData.ICharg, response.data.EMessage);
            dispatch(getAllComponents(pallet.identifier));
            return { success: true };
          } else {
            console.log("Error!");
            console.log(response.data?.EMessage);
            notifyErrorInSAP(xmlData.ICharg, response.data?.EMessage);
            return { success: false };
          }
        }
        return { success: false };
      })
      .catch((error) => {
        dispatch(setLoadingProcessInSap(false));
        console.log(error);
        notifyErrorInSAP(xmlData.ICharg, error?.message || "Error de conexión");
        return { success: false };
      });
  };
