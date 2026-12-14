import { useCallback, useState } from "react";
import { usePalletAmount } from "../hooks/usePalletAmount";
import { usePaletizationFlow } from "../hooks/usePaletizationFlow";
import ComponentsTable from "../partials/paletization/ComponentsTable";
import GenealogyChecklist from "../partials/paletization/GenealogyChecklist";
import PaletizationHeader from "../partials/paletization/PaletizationHeader";
import PaletizationSummaryCards from "../partials/paletization/PaletizationSummaryCards";
import PaletizationBanners from "../partials/paletization/PaletizationBanners";
import OrderInfoCards from "../partials/paletization/OrderInfoCards";
import TestResultsCard from "../partials/paletization/TestResultsCard";
import EventLogCard from "../partials/paletization/EventLogCard";
import PaletizationModals from "../partials/paletization/PaletizationModals";

function PaletizationView() {
  const [, setSelectedItems] = useState([]);
  const handleSelectedItems = useCallback((items) => {
    setSelectedItems([...items]);
  }, []);

  const {
    isEditingPalletAmount,
    editablePalletAmount,
    handlePalletAmountDoubleClick,
    handlePalletAmountChange,
    handlePalletAmountBlur,
    handlePalletAmountKeyPress,
  } = usePalletAmount();

  const {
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
    barcodePallet,
    barcodeProduct,
    hasProcessed,
    palletProductValidated,
    handleNew,
    handleNotify,
    handleInspectionComplete,
    modals,
  } = usePaletizationFlow({ isEditingPalletAmount });

  return (
    <>
      <div className="px-4 sm:px-6 lg:px-8 py-2 w-full max-w-10xl mx-auto">
        <div className="max-w-full mx-4 py-0 sm:mx-auto sm:px-6 lg:px-4">
          <PaletizationHeader
            orderSelected={orderSelected}
            globalStatus={globalStatus}
            barcodeProduct={barcodeProduct}
            metadata={metadata}
            componentsList={componentsList}
            isLoading={isLoading}
            hasProcessed={hasProcessed}
            editablePalletAmount={editablePalletAmount}
            palletSelected={palletSelected}
            onNew={handleNew}
            onNotify={handleNotify}
          />

          <div className="max-w-full mx-4 py-0 sm:mx-auto">
            <PaletizationSummaryCards
              orderSelected={orderSelected}
              barcodePallet={barcodePallet}
              barcodeProduct={barcodeProduct}
              componentsCount={componentsList.length}
              isEditingPalletAmount={isEditingPalletAmount}
              editablePalletAmount={editablePalletAmount}
              onPalletAmountDoubleClick={handlePalletAmountDoubleClick}
              onPalletAmountChange={handlePalletAmountChange}
              onPalletAmountBlur={handlePalletAmountBlur}
              onPalletAmountKeyPress={handlePalletAmountKeyPress}
            />

            <PaletizationBanners
              hasPallet={hasPallet}
              sapAttempted={palletSelected?.sap_attempted}
              palletProductValidated={palletProductValidated}
              expectedProductCode={expectedProductCode}
            />

            <div className="sm:flex sm:space-x-4">
              <OrderInfoCards
                orderSelected={orderSelected}
                effectiveOrder={effectiveOrder}
              />

              <TestResultsCard
                testResultsList={testResultsList}
                globalStatus={globalStatus}
                serviceStatuses={serviceStatuses}
              />

              <section
                style={{
                  maxHeight: "645px",
                  minHeight: "200px",
                  overflowY: "scroll",
                }}
                className="inline-block align-bottom rounded-lg border border-slate-200 text-left overflow-hidden mb-4 w-full sm:my-4 w-3/4"
              >
                <div className="bg-white p-5">
                  <h3 className="bg-white text-md font-medium text-gray">
                    Listado de componentes
                  </h3>
                  <div
                    className="flex justify-start"
                    style={{ marginLeft: "-10px" }}
                  >
                    <ComponentsTable selectedItems={handleSelectedItems} />
                    <div></div>
                  </div>
                </div>
              </section>
            </div>
          </div>

          <hr className="solid" />
          <div className="mt-8 flex">
            <h3 className="text-black text-2xl capitalize font-semibold text-gray-400 tracking-tight">
              Información adicional
            </h3>
          </div>

          <div className="sm:flex sm:space-x-4 mt-4">
            <EventLogCard paletizationLog={paletizationLog} />
            <GenealogyChecklist onComplete={handleInspectionComplete} />
          </div>

        </div>
      </div>

      <PaletizationModals
        modals={modals}
        barcodeProduct={barcodeProduct}
        globalStatus={globalStatus}
        serviceStatuses={serviceStatuses}
        testResultsList={testResultsList}
      />
    </>
  );
}

export default PaletizationView;
