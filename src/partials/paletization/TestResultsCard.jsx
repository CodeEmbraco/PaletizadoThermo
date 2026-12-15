import StepperModule from "@keyvaluesystems/react-vertical-stepper";
import TestServiceSemaphore from "../../components/TestServiceSemaphore";
import { stepperStylesOverride } from "../../utils/paletizationUtils";

const Stepper = StepperModule?.default || StepperModule;

function TestResultsCard({ testResultsList, globalStatus, serviceStatuses }) {
  const hasResults = testResultsList && testResultsList.length > 0;

  return (
    <section className="inline-block align-bottom rounded-lg border border-slate-200 text-left overflow-hidden mb-4 w-full sm:w-1/3 sm:my-4">
      <div className="bg-white p-5">
        <h3 className="bg-white text-md font-medium text-gray">
          Resultados de pruebas
        </h3>
        <h3 className="bg-white text-2xl font-semibold text-black">
          {hasResults ? (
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
            <p className="text-black">Resultados de pruebas no disponibles</p>
          )}
        </h3>
        <div
          className="flex grid justify-start"
          style={{ marginLeft: "-10px", marginTop: "10px" }}
        >
          {hasResults ? (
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
    </section>
  );
}

export default TestResultsCard;
