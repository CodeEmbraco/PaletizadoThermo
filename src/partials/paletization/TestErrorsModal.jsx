import StepperModule from "@keyvaluesystems/react-vertical-stepper";
import ModalBlank from "../../components/ModalBlank";
import TestServiceSemaphore from "../../components/TestServiceSemaphore";
import { stepperStylesOverride } from "../../utils/paletizationUtils";

const Stepper = StepperModule?.default || StepperModule;

function TestErrorsModal({
  modalOpen,
  setModalOpen,
  barcodeProduct,
  globalStatus,
  serviceStatuses,
  testResultsList,
}) {
  return (
    <ModalBlank
      id="info-modal"
      modalOpen={modalOpen}
      setModalOpen={setModalOpen}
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
                El componente no puede ser montado ya que hay uno o más errores
                en sus pruebas, es posible que el componente se encuentre
                dañado:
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
                      styles={stepperStylesOverride}
                    />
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
                setModalOpen(false);
              }}
            >
              Entendido
            </button>
          </div>
        </div>
      </div>
    </ModalBlank>
  );
}

export default TestErrorsModal;
