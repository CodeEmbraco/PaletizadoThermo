import { useEffect, useState } from "react";
import ModalBasic from "./ModalBasic";
import {
  DEFAULT_REVISION_LABELS,
  REVISION_LETTERS,
  getRevisionOverrides,
  saveRevisionOverrides,
} from "../utils/revisionLabel";

function RevisionLabelConfigModal({ modalOpen, setModalOpen }) {
  const [overrides, setOverrides] = useState(getRevisionOverrides);

  // Releer al abrir por si cambió en otra pestaña
  useEffect(() => {
    if (modalOpen) setOverrides(getRevisionOverrides());
  }, [modalOpen]);

  const updateOverrides = (next) => {
    setOverrides(next);
    saveRevisionOverrides(next);
  };

  // Elegir la letra default equivale a restablecer: se borra la manual
  const handleLetterChange = (partNumber, letter) => {
    const next = { ...overrides };
    if (letter === DEFAULT_REVISION_LABELS[partNumber]) delete next[partNumber];
    else next[partNumber] = letter;
    updateOverrides(next);
  };

  return (
    <ModalBasic
      id="revision-label-config-modal"
      title="Configuración"
      modalOpen={modalOpen}
      setModalOpen={setModalOpen}
    >
      <div className="px-5 py-4">
        <div className="text-sm font-semibold text-slate-800 mb-1">
          Revision Label — Etiqueta QR Thermo
        </div>
        <p className="text-sm text-slate-500 mb-4">
          Selecciona la letra que se imprimirá en la etiqueta. Usa
          "Restablecer" para volver a la letra default.
        </p>
        <table className="table-auto w-full text-sm">
          <thead className="text-xs uppercase text-slate-500 bg-slate-50 border-y border-slate-200">
            <tr>
              <th className="px-3 py-2 text-left font-semibold">Part Number</th>
              <th className="px-3 py-2 text-center font-semibold">Revisión</th>
              <th className="px-3 py-2 text-left font-semibold">Estado</th>
              <th className="px-3 py-2"></th>
            </tr>
          </thead>
          <tbody className="divide-y divide-slate-200">
            {Object.entries(DEFAULT_REVISION_LABELS).map(
              ([partNumber, defaultLabel]) => {
                const isManual = partNumber in overrides;
                return (
                  <tr key={partNumber}>
                    <td className="px-3 py-3 text-slate-800 font-medium">
                      {partNumber}
                    </td>
                    <td className="px-3 py-3 text-center">
                      <select
                        className="form-select py-1 text-slate-800"
                        value={isManual ? overrides[partNumber] : defaultLabel}
                        onChange={(e) =>
                          handleLetterChange(partNumber, e.target.value)
                        }
                      >
                        {REVISION_LETTERS.map((letter) => (
                          <option key={letter} value={letter}>
                            {letter === defaultLabel
                              ? `${letter} (default)`
                              : letter}
                          </option>
                        ))}
                      </select>
                    </td>
                    <td className="px-3 py-3">
                      {isManual ? (
                        <span className="text-xs font-semibold text-yellow-700 bg-yellow-100 rounded-full px-2 py-0.5">
                          Manual (default {defaultLabel})
                        </span>
                      ) : (
                        <span className="text-xs font-semibold text-slate-500 bg-slate-100 rounded-full px-2 py-0.5">
                          Default
                        </span>
                      )}
                    </td>
                    <td className="px-3 py-3 text-right">
                      {isManual && (
                        <button
                          className="btn-sm border-slate-200 hover:border-slate-300 text-slate-600"
                          onClick={(e) => {
                            e.stopPropagation();
                            handleLetterChange(partNumber, defaultLabel);
                          }}
                        >
                          Restablecer
                        </button>
                      )}
                    </td>
                  </tr>
                );
              }
            )}
          </tbody>
        </table>
      </div>
      <div className="px-5 py-4 border-t border-slate-200 flex justify-end">
        <button
          className="btn-sm bg-primary hover:bg-primary-500 text-white"
          onClick={(e) => {
            e.stopPropagation();
            setModalOpen(false);
          }}
        >
          Cerrar
        </button>
      </div>
    </ModalBasic>
  );
}

export default RevisionLabelConfigModal;
