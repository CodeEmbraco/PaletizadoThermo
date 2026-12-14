import React, { useEffect } from "react";
import { Routes, Route, useLocation, Navigate } from "react-router-dom";
import "./App.css";

import "./css/style.scss";
import './charts/ChartjsConfig';

import PalatizationDashboard from "./pages/PaletizationDashboard";
import LabelPrinting from "./partials/genealogy/LabelPrinting";
import { Toaster, ToastBar } from "react-hot-toast";
import LogsPage from "./pages/LogsPage";
import DevModePanel from "./dev/DevModePanel";

function App() {
  const location = useLocation();

  useEffect(() => {
    document.querySelector("html").style.scrollBehavior = "auto";
    window.scroll({ top: 0 });
    document.querySelector("html").style.scrollBehavior = "";
  }, [location.pathname]);

  return (
    <>
      <Routes>
        <Route path="/" element={<Navigate to="/paletization" replace />} />
        <Route path="/paletization" element={<PalatizationDashboard />} />
        <Route path="/print-label" element={<LabelPrinting />} />
        <Route path="/logs" element={<LogsPage />} />
        <Route path="*" element={<Navigate to="/paletization" replace />} />
      </Routes>
      <Toaster
        position="bottom-right"
        reverseOrder={false}
        gutter={8}
        containerClassName="bg-transparent"
        containerStyle={{ backgroundColor: "transparent", background: "transparent" }}
        toastOptions={{
          // Define default options
          style: {

          },

          duration: 2000,

          // Default options for specific types
          success: {
            duration: 2000,
          },
        }}
      >
        {(t) => (
          <ToastBar toast={t} />
        )}
      </Toaster>
      <DevModePanel />
    </>
  );
}

export default App;
