import { createSlice } from "@reduxjs/toolkit";
import axios from "axios";
import { endpointsCodes } from "./endpointCodes";
import { notifyError } from "../../partials/paletization/Toasts";

const initialState = {
  orderSelected: {},
  metadataOrderSelected: [],
  palletAmount: 0,
  differentOrderSelected: null,
  qrGenealogy: [],
  notFound: { code: null, msg: "", state: false },
};

const orderSelectedSlice = createSlice({
  initialState,
  name: "orderSelected",
  extraReducers: (builder) => {},
  reducers: {
    setOrderSelected: (state, action) => {
      state.orderSelected = action.payload;
    },
    setMetadataOrderSelected: (state, action) => {
      state.metadataOrderSelected = action.payload;
    },
    setPalletAmount: (state, action) => {
      state.palletAmount = action.payload;
    },
    setDifferentOrderSelected: (state, action) => {
      state.differentOrderSelected = action.payload;
    },
    setQrGenealogy: (state, action) => {
      state.qrGenealogy = action.payload;
    },
    setNotFound: (state, action) => {
      state.notFound = action.payload;
    },
  },
});

export const {
  setOrderSelected,
  setMetadataOrderSelected,
  setPalletAmount,
  setDifferentOrderSelected,
  setQrGenealogy,
  setNotFound,
} = orderSelectedSlice.actions;

export const selectOrderSelected = (state) => state.orderSelected.orderSelected;
export const metadataOrderSelected = (state) =>
  state.orderSelected.metadataOrderSelected;
export const palletAmount = (state) => state.orderSelected.palletAmount;
export const differentOrderSelected = (state) => state.orderSelected.differentOrderSelected;
export const selectQrGenealogy = (state) => state.orderSelected.qrGenealogy;

export const getMetadataFromOrder = (idMaterial) => (dispatch) => {
  axios
    .get(
      `http://10.13.225.20:8001/api/v1/material-metadata?id_material=${idMaterial}`,
    )
    .then((response) => {
      if (response.status === 200) {
        const desiredCaractIDs = [
          151, 119, 3, 4, 119, 118, 1, 120, 181, 115, 185, 299,
        ];
        const selecteCaract = response.data.filter((obj) =>
          desiredCaractIDs.includes(obj.ID_CARACTMATERIAL),
        );
        console.log(selecteCaract);
        dispatch(setMetadataOrderSelected(selecteCaract));
        if (selecteCaract.length > 0) {
          const palletAmount = selecteCaract.find(
            (obj) => obj.ID_CARACTMATERIAL === 185,
          )?.DE_VALORCARACTMAT;
          dispatch(setPalletAmount(palletAmount));
        }
      } else {
        notifyError("No se encontró el id de material " + idMaterial);
      }
    })
    .catch((error) => {
      notifyError("No se encontró el id de material " + idMaterial);
      endpointsCodes(error, dispatch, setNotFound);
    });
};

export const getPalletSeriesFromSAP =
  (aufnr, matnr, palletNumber, box_number) => async (dispatch) => {
    console.log("Get Pallet Series From SAP ");
    const xmlData = {
      numin: "F",
      aufnr: aufnr,
      matnr: matnr,
      pallet: palletNumber,
      box_number: box_number,
    };

    console.log("Llamando series guardades con xmldata", xmlData);
    try {
      const response = await fetch(
        `http://10.13.225.20:9003/api/v1/paletization/pallets/sap/get_pallet_series/`,
        {
          method: "POST",
          headers: {
            "Content-Type": "application/json",
          },
          body: JSON.stringify(xmlData),
        },
      );

      if (!response.ok) {
        notifyError("Hubo un error recuperando la data de la orden");
        return;
      }

      const data = await response.json();

      console.log("OBTENIENDO PALLET SERIAL FROM SAP ");
      console.log("Response Desde la FUncion: ", data);

      const parsedData = JSON.parse(data.EJsonHeader);

      dispatch(setMetadataOrderSelected(parsedData));
      dispatch(setPalletAmount(parsedData.pallet.to));
    } catch (error) {
      console.error(error);
    }
  };

export const getQRThermo = (serialNo) => (dispatch) => {
  // 515380100826DHFI9 
  // Tomamos solo los últimos 8 caracteres
  const data = {
    serialNo: serialNo.slice(-8),
  };
  console.log("HDR Estoy en getQRThermo");
  dispatch(setQrGenealogy([]));
  axios
    .post(
      "http://em10vs0010.embraco.com:8002/api/v1/paletization/thermo/get_qr/",
      data,
    )
    .then((response) => {
      if (response.status === 200) {
        console.log("QR Thermo obtenido con exito:", response.data);

        if (Array.isArray(response.data)) {
          dispatch(setQrGenealogy(response.data));
        }

        const orderLine = Array.isArray(response.data)
          ? response.data.find((item) =>
              typeof item === "string" && item.startsWith("Order:"),
            )
          : null;

        if (orderLine) {
          const orderValue = orderLine.split(":")[1]?.trim() || null;
          if (orderValue) {
            dispatch(setDifferentOrderSelected(orderValue));
          }
        }
      } else {
        console.log("QR thermo no obtenido", response.data);
      }
    })
    .catch((error) => endpointsCodes(error, dispatch, setNotFound));
};

export default orderSelectedSlice.reducer;
