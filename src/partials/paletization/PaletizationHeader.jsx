import { useRef } from "react";
import { Add, Barcode } from "iconsax-react";
import ReactToPrintModule from "react-to-print";
import BrowserPrintComponent from "../../printerComponent";
import LabelPrinting from "../genealogy/LabelPrinting";

const ReactToPrint =
  ReactToPrintModule?.default ||
  ReactToPrintModule?.ReactToPrint ||
  ReactToPrintModule;

function PaletizationHeader({
  orderSelected,
  globalStatus,
  barcodeProduct,
  metadata,
  componentsList,
  isLoading,
  hasProcessed,
  editablePalletAmount,
  palletSelected,
  onNew,
  onNotify,
}) {
  const labelRef = useRef();

  const isProcessDisabled =
    hasProcessed ||
    componentsList.length < editablePalletAmount ||
    !componentsList.some((component) => component.send_to_sap === false) ||
    palletSelected?.sap_attempted;

  return (
    <header>
      <div className="mt-8">
        <div className="flex flex-wrap items-center justify-between gap-3 min-h-[4rem] py-2">
          <h3 className="text-black text-2xl capitalize font-semibold text-gray-400 tracking-tight">
            Paletización
          </h3>
          {/* Header: Right side */}
          <div className="flex flex-wrap items-center gap-3">
            {Object.keys(orderSelected).length === 0 ? null : (
              <button
                onClick={(e) => {
                  onNew();
                  e.currentTarget.blur();
                }}
                className="border border-slate-300 rounded w-32 h-12 text-base flex justify-center font-semibold"
              >
                <Add
                  className="mr-2 my-auto bg-transparent"
                  color="black"
                  size={20}
                />
                <span className="my-auto text-black font-semibold">NUEVO</span>
              </button>
            )}
            <div>
              <ReactToPrint
                trigger={() => (
                  <button
                    onClick={(e) => {
                      e.currentTarget.blur();
                    }}
                    className={
                      globalStatus === 1
                        ? "w-64 h-12 bg-primary rounded text-white text-base flex justify-center hover:bg-green-500"
                        : "w-64 h-12 bg-secondary rounded text-black text-base flex justify-center hover:text-white disabled:pointer-events-none"
                    }
                    disabled={globalStatus != 1}
                  >
                    <Barcode
                      className="mr-2 my-auto bg-transparent"
                      color="#ffff"
                      size={20}
                    />
                    <span className="bg-transparent my-auto text-white font-semibold hover:bg-green-500">
                      Imprimir etiqueta
                    </span>
                  </button>
                )}
                content={() => labelRef.current}
              />
              <div style={{ display: "none" }}>
                <LabelPrinting
                  ref={labelRef}
                  qrValue={barcodeProduct}
                  metadata={metadata}
                />
              </div>
            </div>
            <BrowserPrintComponent barcodeProduct={barcodeProduct} />
            {componentsList.length === 0 ? null : isLoading ? (
              <button
                onClick={onNotify}
                className="w-64 h-12 btn bg-primary text-white disabled:border-slate-200 disabled:bg-slate-100 disabled:text-slate-400 disabled:cursor-not-allowed shadow-none"
                disabled={true}
              >
                <svg
                  className="animate-spin bg-transparent w-4 h-4 fill-current shrink-0 mr-2"
                  viewBox="0 0 16 16"
                >
                  <path d="M8 16a7.928 7.928 0 01-3.428-.77l.857-1.807A6.006 6.006 0 0014 8c0-3.309-2.691-6-6-6a6.006 6.006 0 00-5.422 8.572l-1.806.859A7.929 7.929 0 010 8c0-4.411 3.589-8 8-8s8 3.589 8 8-3.589 8-8 8z" />
                </svg>
                <span className="bg-transparent my-auto text-white font-semibold">
                  Cargando...
                </span>
              </button>
            ) : (
              <button
                onClick={(e) => {
                  onNotify();
                  e.currentTarget.blur();
                }}
                className={
                  isProcessDisabled
                    ? "w-64 h-12 bg-secondary rounded text-slate-400 text-base flex justify-center cursor-not-allowed opacity-70"
                    : "w-64 h-12 bg-primary rounded text-white text-base flex justify-center hover:bg-green-500"
                }
                disabled={isProcessDisabled}
              >
                <span className="bg-transparent my-auto text-white font-semibold">
                  Procesar
                </span>
              </button>
            )}
          </div>
        </div>
      </div>
    </header>
  );
}

export default PaletizationHeader;
