import { Box1, Notepad2 } from "iconsax-react";

function OrderInfoCards({ orderSelected, effectiveOrder }) {
  const hasOrder = Object.keys(orderSelected).length > 0;

  return (
    <div className="flex flex-col w-1/3" style={{ paddingRight: "7px" }}>
      <section className="inline-block align-bottom rounded-lg border border-slate-200 text-left overflow-hidden mb-4 w-full sm:my-4">
        <div className="bg-white p-5">
          <div className="sm:flex sm:items-start bg-white">
            <div className="bg-white text-center sm:mt-0 sm:ml-2 sm:text-left">
              <div className="flex items-center">
                <Notepad2 className="mr-2" color="#A0A2A6" size={20} />
                <h3 className="bg-white text-md font-medium text-gray">
                  Órden
                </h3>
              </div>
              <p className="bg-white text-3xl font-bold text-black">
                {!hasOrder ? "Selecciona órden" : effectiveOrder}
              </p>
            </div>
          </div>
        </div>
      </section>

      <section className="inline-block align-bottom rounded-lg border border-slate-200 text-left overflow-hidden mb-4 w-full sm:my-4">
        <div className="bg-white p-5">
          <div className="sm:flex sm:items-start bg-white">
            <div className="bg-white text-center sm:mt-0 sm:ml-2 sm:text-left">
              <div className="flex items-center">
                <Box1
                  variant="Outline"
                  className="mr-2"
                  color="#A0A2A6"
                  size={20}
                />
                <h3 className="bg-white text-md font-medium text-gray">
                  Producto
                </h3>
              </div>
              <p className="bg-white text-3xl font-bold text-black">
                {!hasOrder ? "--------" : orderSelected.matnr.slice(-9)}
              </p>
            </div>
          </div>
        </div>
      </section>
    </div>
  );
}

export default OrderInfoCards;
