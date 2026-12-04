import React, { useState, useEffect, useCallback } from "react";
import LogsItem from "./LogsTableItem";
import { ArrowLeft, ArrowRight } from "iconsax-react";
import DropdownFilter from "../../components/DropdownFilter";
import { PALETIZATION_API_BASE_URL, WORKSTATION } from "../../config/api";

function LogsTable() {
  const [currentPage, setCurrentPage] = useState(1);
  const [totalPages, setTotalPages] = useState(1);
  const [pallets, setPallets] = useState([]);
  const [count, setCount] = useState(0);
  const [activeFilter, setActiveFilter] = useState("all");

  const defaultQuery = `&workstation=${WORKSTATION}`;

  const buildFilterQuery = useCallback(
    (filterValue) => {
      if (!filterValue || filterValue === "none" || filterValue === "all") {
        return defaultQuery;
      }
      return `${defaultQuery}&sap_success=${filterValue}`;
    },
    [defaultQuery]
  );

  const fetchPallets = useCallback(
    async (queryParams, page = currentPage) => {
      const effectiveQuery =
        queryParams && queryParams !== defaultQuery
          ? queryParams
          : buildFilterQuery(activeFilter);
      try {
        const response = await fetch(
          `${PALETIZATION_API_BASE_URL}/paletization/logs/?page=${page}&page_size=10${effectiveQuery}`
        );
        if (!response.ok) {
          throw new Error(`HTTP ${response.status}`);
        }
        const data = await response.json();
        const nextPallets = data?.results?.pallets || [];
        const nextCount = data?.count || 0;
        setPallets(nextPallets);
        setCount(nextCount);
        setTotalPages(Math.max(1, Math.ceil(nextCount / 10)));
      } catch (error) {
        console.error("Error fetching pallets:", error);
      }
    },
    [activeFilter, buildFilterQuery, currentPage]
  );

  useEffect(() => {
    fetchPallets(buildFilterQuery(activeFilter), currentPage);
  }, [activeFilter, currentPage, buildFilterQuery, fetchPallets]);

  const handlePrevClick = () => {
    if (currentPage > 1) {
      setCurrentPage((prev) => prev - 1);
    }
  };

  const handleNextClick = () => {
    if (currentPage < totalPages) {
      setCurrentPage((prev) => prev + 1);
    }
  };

  const applyFilter = (sapSuccess) => {
    setActiveFilter(sapSuccess);
    setCurrentPage(1);
  };

  return (
    <div className="bg-white rounded-sm relative w-full">
      <header className="px-5 py-4 flex justify-between sticky top-0 bg-white z-10">
        <h2 className="text-left font-semibold text-slate-800">
          Resultados:{" "}
          <span className="text-slate-400 font-medium">
            {count}
          </span>
        </h2>
        <nav
          className="flex justify-between"
          role="navigation"
          aria-label="Navigation"
        >
          <DropdownFilter applyFilter={applyFilter} />
          <div className="mr-2 ml-4">
            <button
              type="button"
              onClick={handlePrevClick}
              disabled={currentPage === 1}
              className={
                currentPage === 1
                  ? "btn bg-white border-slate-200 text-slate-300 cursor-not-allowed"
                  : "btn bg-white border-slate-200 hover:border-slate-300 text-black"
              }
            >
              <ArrowLeft
                size={20}
                color={currentPage === 1 ? "#CBD5E1" : undefined}
              />
              <span className="hidden sm:inline">&nbsp;Previo</span>
            </button>
          </div>

          <div className="text-right ml-2">
            <button
              type="button"
              onClick={handleNextClick}
              disabled={currentPage === totalPages}
              className={
                currentPage === totalPages
                  ? "btn bg-white border-slate-200 text-slate-300 cursor-not-allowed"
                  : "btn bg-white border-slate-200 hover:border-slate-300 text-black"
              }
            >
              <span className="hidden sm:inline">Siguiente&nbsp;</span>
              <ArrowRight
                size={20}
                color={currentPage === totalPages ? "#CBD5E1" : undefined}
              />
            </button>
          </div>
        </nav>
      </header>
      <div>
        {/* Table */}
        <div className="overflow-x-auto">
          <table className="table-auto w-full">
            {/* Table header */}
            <thead className="text-xs font-semibold uppercase text-slate-500 bg-slate-50 border-t border-b border-slate-200">
              <tr>
                <th className="px-2 first:pl-5 last:pr-5 py-3 whitespace-nowrap">
                  <span className="sr-only">Menu</span>
                </th>
                <th className="px-2 first:pl-5 last:pr-5 py-3 whitespace-nowrap">
                  <div className="font-semibold text-left">ID</div>
                </th>
                <th className="px-2 first:pl-5 last:pr-5 py-3 whitespace-nowrap">
                  <div className="font-semibold">Lote</div>
                </th>
                <th className="px-2 first:pl-5 last:pr-5 py-3 whitespace-nowrap">
                  <div className="font-semibold text-center">Producto</div>
                </th>
                <th className="px-2 first:pl-5 last:pr-5 py-3 whitespace-nowrap">
                  <div className="font-semibold text-center">Órden</div>
                </th>
                {/* <th className="px-2 first:pl-5 last:pr-5 py-3 whitespace-nowrap">
                  <div className="font-semibold text-left">
                    Código de mat. (Compresor)
                  </div>
                </th>
                <th className="px-2 first:pl-5 last:pr-5 py-3 whitespace-nowrap">
                  <div className="font-semibold text-left">
                    Serial (Compresor)
                  </div>
                </th> */}
                <th className="px-2 first:pl-5 last:pr-5 py-3 whitespace-nowrap">
                  <div className="font-semibold text-center">Cantidad esperada</div>
                </th>
                <th className="px-2 first:pl-5 last:pr-5 py-3 whitespace-nowrap">
                  <div className="font-semibold text-center">Cantidad montada</div>
                </th>
                <th className="px-2 first:pl-5 last:pr-5 py-3 whitespace-nowrap">
                  <div className="font-semibold text-center">
                    Fecha de creación
                  </div>
                </th>
                <th className="px-2 first:pl-5 last:pr-5 py-3 whitespace-nowrap">
                  <div className="font-semibold text-center">SAP Status</div>
                </th>
                <th className="px-2 first:pl-5 last:pr-5 py-3 whitespace-nowrap">
                  <div className="font-semibold text-center">Acciones</div>
                </th>
              </tr>
            </thead>
            {/* Table body */}
            <tbody className="text-sm divide-y divide-slate-200">
              {Object.keys(pallets).length > 0 && pallets.length > 0
                ? pallets.map((element, index) => {
                    const rowNumber = index + 1;
                    return (
                      <LogsItem
                        fetchPallets={fetchPallets}
                        key={element.pallet.id}
                        rowNumber={rowNumber}
                        id={element.pallet.id}
                        product={element.pallet.product}
                        order={element.pallet.order}
                        identifier={element.pallet.identifier}
                        quantity={element.pallet.quantity}
                        mounted_components_count={element.mounted_components_count}
                        mounted_components={element.mounted_components}
                        datetimeCreated={element.pallet.datetime_created}
                        sendToSAP={element.pallet.send_to_sap}
                        sapStatus={element.pallet.sap_status}
                        sapSuccess={element.pallet.sap_success}
                      />
                    );
                  })
                : ""}
            </tbody>
          </table>
          <div></div>
        </div>
      </div>
    </div>
  );
}

export default LogsTable;
