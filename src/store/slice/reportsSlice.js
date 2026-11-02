import { createSlice } from "@reduxjs/toolkit";

const initialState = {
  paletizationReportOpen: false,
};

// El modal del reporte vive en el navbar, pero la vista de paletizado necesita
// saber si está abierto para no procesar escaneos mientras se llenan filtros.
const reportsSlice = createSlice({
  initialState,
  name: "reports",
  reducers: {
    setPaletizationReportOpen: (state, action) => {
      state.paletizationReportOpen = action.payload;
    },
  },
});

export const { setPaletizationReportOpen } = reportsSlice.actions;

export const selectPaletizationReportOpen = (state) =>
  state.reports.paletizationReportOpen;

export default reportsSlice.reducer;
