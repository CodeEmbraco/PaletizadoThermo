import { useEffect, useState } from "react";
import ModalBasic from "./ModalBasic";
import { notifyError } from "../partials/paletization/Toasts";
import { toast } from "react-hot-toast";
import {
  downloadReportCsv,
  downloadReportXlsx,
  fetchPaletizationReport,
} from "../utils/paletizationReport";

const MAX_DAYS = 31;

const SEARCH_MODES = [
  {
    key: "dates",
    label: "Rango de fechas",
    help: `Todas las unidades paletizadas entre las dos fechas (máximo ${MAX_DAYS} días).`,
  },
  {
    key: "pallet",
    label: "Número de palet",
    help: "Todas las unidades montadas en el palet indicado.",
  },
  {
    key: "serial",
    label: "Número de serie",
    help: "Una sola unidad condensadora con su palet y su prueba eléctrica.",
  },
];

const EMPTY_FILTERS = { dateFrom: "", dateTo: "", pallet: "", serial: "" };

// Días entre dos fechas AAAA-MM-DD, contando ambos extremos.
function daysInRange(from, to) {
  const ms = new Date(to) - new Date(from);
  return Math.round(ms / 86400000) + 1;
}

function PaletizationReportModal({ modalOpen, setModalOpen }) {
  const [mode, setMode] = useState("dates");
  const [filters, setFilters] = useState(EMPTY_FILTERS);
  const [format, setFormat] = useState("xlsx");
  const [loading, setLoading] = useState(false);

  // Cada vez que se abre, empieza limpio.
  useEffect(() => {
    if (modalOpen) {
      setMode("dates");
      setFilters(EMPTY_FILTERS);
    }
  }, [modalOpen]);

  const updateFilter = (key) => (e) =>
    setFilters({ ...filters, [key]: e.target.value });

  // Solo se envía el filtro del modo elegido.
  const activeFilters =
    mode === "dates"
      ? { dateFrom: filters.dateFrom, dateTo: filters.dateTo }
      : mode === "pallet"
      ? { pallet: filters.pallet }
      : { serial: filters.serial };

  let dateError = "";
  if (mode === "dates" && filters.dateFrom && filters.dateTo) {
    const days = daysInRange(filters.dateFrom, filters.dateTo);
    if (days < 1) dateError = "La fecha inicial no puede ser mayor a la final.";
    else if (days > MAX_DAYS) dateError = `El rango máximo es de ${MAX_DAYS} días.`;
  }

  const isComplete =
    mode === "dates"
      ? filters.dateFrom && filters.dateTo && !dateError
      : mode === "pallet"
      ? filters.pallet.trim()
      : filters.serial.trim();

  const handleDownload = async () => {
    setLoading(true);
    try {
      const data = await fetchPaletizationReport(activeFilters);
      if (!data.results || data.results.length === 0) {
        notifyError("No hay registros con ese filtro");
        return;
      }
      if (format === "csv") downloadReportCsv(data.results);
      else await downloadReportXlsx(data.results);
      toast.success(`Reporte generado: ${data.results.length} registros`);
    } catch (error) {
      notifyError(error.message);
    } finally {
      setLoading(false);
    }
  };

  const currentMode = SEARCH_MODES.find((m) => m.key === mode);

  return (
    <ModalBasic
      id="paletization-report-modal"
      title="Reporte de Paletizado y Prueba Eléctrica"
      modalOpen={modalOpen}
      setModalOpen={setModalOpen}
    >
      <div className="px-5 py-4 space-y-4 w-[30rem] max-w-full text-left">
        <div>
          <div className="block text-sm font-medium mb-2">Buscar por</div>
          <div className="flex rounded border border-slate-200 overflow-hidden">
            {SEARCH_MODES.map((m) => (
              <button
                key={m.key}
                type="button"
                onClick={(e) => {
                  e.stopPropagation();
                  setMode(m.key);
                }}
                className={`flex-1 px-3 py-2 text-sm font-semibold ${
                  mode === m.key
                    ? "bg-primary text-white"
                    : "bg-white text-slate-600 hover:bg-slate-50"
                }`}
              >
                {m.label}
              </button>
            ))}
          </div>
          <p className="text-sm text-slate-500 mt-2">{currentMode.help}</p>
        </div>

        {mode === "dates" && (
          <div>
            <div className="grid grid-cols-2 gap-3">
              <div>
                <label className="block text-sm font-medium mb-1" htmlFor="report-date-from">
                  Fecha inicial
                </label>
                <input
                  id="report-date-from"
                  type="date"
                  className="form-input w-full"
                  value={filters.dateFrom}
                  onChange={updateFilter("dateFrom")}
                />
              </div>
              <div>
                <label className="block text-sm font-medium mb-1" htmlFor="report-date-to">
                  Fecha final
                </label>
                <input
                  id="report-date-to"
                  type="date"
                  className="form-input w-full"
                  value={filters.dateTo}
                  onChange={updateFilter("dateTo")}
                />
              </div>
            </div>
            {dateError && (
              <p className="text-sm text-red-500 mt-2">{dateError}</p>
            )}
          </div>
        )}

        {mode === "pallet" && (
          <div>
            <label className="block text-sm font-medium mb-1" htmlFor="report-pallet">
              Número de palet
            </label>
            <input
              id="report-pallet"
              type="text"
              className="form-input w-full"
              value={filters.pallet}
              onChange={updateFilter("pallet")}
            />
          </div>
        )}

        {mode === "serial" && (
          <div>
            <label className="block text-sm font-medium mb-1" htmlFor="report-serial">
              Número de serie
            </label>
            <input
              id="report-serial"
              type="text"
              className="form-input w-full"
              value={filters.serial}
              onChange={updateFilter("serial")}
            />
          </div>
        )}

        <div>
          <div className="block text-sm font-medium mb-1">Formato</div>
          <div className="flex space-x-6">
            <label className="flex items-center text-sm">
              <input
                type="radio"
                className="form-radio"
                name="report-format"
                checked={format === "xlsx"}
                onChange={() => setFormat("xlsx")}
              />
              <span className="ml-2">Excel (.xlsx)</span>
            </label>
            <label className="flex items-center text-sm">
              <input
                type="radio"
                className="form-radio"
                name="report-format"
                checked={format === "csv"}
                onChange={() => setFormat("csv")}
              />
              <span className="ml-2">CSV</span>
            </label>
          </div>
        </div>
      </div>
      <div className="px-5 py-4 border-t border-slate-200 flex justify-end space-x-2">
        <button
          className="btn-sm border-slate-200 hover:border-slate-300 text-slate-600"
          onClick={(e) => {
            e.stopPropagation();
            setModalOpen(false);
          }}
        >
          Cancelar
        </button>
        <button
          className="btn-sm bg-primary hover:bg-primary-500 text-white disabled:bg-slate-100 disabled:text-slate-400 disabled:cursor-not-allowed"
          disabled={!isComplete || loading}
          onClick={(e) => {
            e.stopPropagation();
            handleDownload();
          }}
        >
          {loading ? "Generando..." : "Descargar"}
        </button>
      </div>
    </ModalBasic>
  );
}

export default PaletizationReportModal;
