import { Category, Grid8, HashtagSquare, Health } from "iconsax-react";

function PaletizationSummaryCards({
  orderSelected,
  barcodePallet,
  barcodeProduct,
  componentsCount,
  isEditingPalletAmount,
  editablePalletAmount,
  onPalletAmountDoubleClick,
  onPalletAmountChange,
  onPalletAmountBlur,
  onPalletAmountKeyPress,
}) {
  const hasOrder = Object.keys(orderSelected).length > 0;

  return (
    <div className="sm:flex sm:space-x-4">
      <section className="inline-block align-bottom rounded-lg border border-slate-200 text-left overflow-hidden mb-4 w-full sm:w-1/3 sm:my-4">
        <div className="bg-white p-5">
          <div className="sm:flex sm:items-start bg-white">
            <div className="bg-white text-center sm:mt-0 sm:ml-2 sm:text-left">
              <div className="flex items-center">
                <Grid8 className="mr-2" color="#A0A2A6" size={20} />
                <h3 className="bg-white text-md font-medium text-gray">
                  Pallet
                </h3>
              </div>

              <p className="bg-white text-3xl font-bold text-black">
                {!hasOrder ? "Selecciona órden" : barcodePallet}
              </p>
            </div>
          </div>
        </div>
      </section>

      <section className="inline-block align-bottom rounded-lg border border-slate-200 text-left overflow-hidden mb-4 w-full sm:w-1/3 sm:my-4">
        <div className="bg-white p-5">
          <div className="sm:flex sm:items-start bg-white">
            <div className="bg-white text-center sm:mt-0 sm:ml-2 sm:text-left">
              <div className="flex items-center">
                <Category className="mr-2" color="#A0A2A6" size={20} />
                <h3 className="bg-white text-md font-medium text-gray">
                  Número serial actual
                </h3>
              </div>

              <p className="bg-white text-3xl font-bold text-black">
                {!hasOrder ? "--------" : barcodeProduct}
              </p>
            </div>
          </div>
        </div>
      </section>

      <section className="inline-block align-bottom rounded-lg border border-slate-200 text-left overflow-hidden mb-4 w-full sm:w-1/6 sm:my-4">
        <div className="bg-white p-5">
          <div className="sm:flex sm:items-start bg-white">
            <div className="bg-white text-center sm:mt-0 sm:ml-2 sm:text-left">
              <div className="flex items-center">
                <HashtagSquare
                  variant="Outline"
                  className="mr-2"
                  color="#A0A2A6"
                  size={20}
                />
                <h3 className="bg-white text-md font-medium text-gray">
                  Cantidad pallet
                </h3>
              </div>

              <p className="bg-white text-3xl font-bold text-black">
                {isEditingPalletAmount ? (
                  <input
                    type="number"
                    value={editablePalletAmount}
                    onChange={onPalletAmountChange}
                    onBlur={onPalletAmountBlur}
                    onKeyPress={onPalletAmountKeyPress}
                    className="bg-transparent border-b-2 border-blue-500 outline-none text-3xl font-bold text-black w-20"
                    autoFocus
                    min="1"
                  />
                ) : (
                  <span
                    onDoubleClick={onPalletAmountDoubleClick}
                    className="cursor-pointer hover:bg-gray-100 px-2 py-1 rounded"
                    title="Double click to edit"
                  >
                    {editablePalletAmount}
                  </span>
                )}
              </p>
            </div>
          </div>
        </div>
      </section>

      <section className="inline-block align-bottom rounded-lg border border-slate-200 text-left overflow-hidden mb-4 w-full sm:w-1/6 sm:my-4">
        <div className="bg-white p-5">
          <div className="sm:flex sm:items-start bg-white">
            <div className="bg-white text-center sm:mt-0 sm:ml-2 sm:text-left">
              <div className="flex items-center">
                <Health className="mr-2" color="#A0A2A6" size={20} />
                <h3 className="bg-white text-md font-medium text-gray">
                  Total montados
                </h3>
              </div>

              <p className="bg-white text-3xl font-bold text-black">
                {!hasOrder ? "--------" : componentsCount}
              </p>
            </div>
          </div>
        </div>
      </section>
    </div>
  );
}

export default PaletizationSummaryCards;
