function PaletizationBanners({
  hasPallet,
  sapAttempted,
  palletProductValidated,
  expectedProductCode,
}) {
  return (
    <>
      {/* Banner: pallet cerrado */}
      {hasPallet && sapAttempted && (
        <div className="bg-red-50 border-2 border-red-500 rounded-lg px-5 py-3 mb-4 flex items-center space-x-3">
          <svg
            className="shrink-0 text-red-500 w-6 h-6"
            fill="none"
            viewBox="0 0 24 24"
            stroke="currentColor"
            strokeWidth={2}
          >
            <path
              strokeLinecap="round"
              strokeLinejoin="round"
              d="M12 15v2m0 0v2m0-2h2m-2 0H10m2-11a7 7 0 100 14 7 7 0 000-14z"
            />
            <path strokeLinecap="round" strokeLinejoin="round" d="M12 9v4" />
          </svg>
          <div>
            <p className="font-semibold text-red-800 text-sm">
              Pallet cerrado — ya fue procesado en SAP
            </p>
            <p className="text-xs text-red-700 mt-0.5">
              No se pueden realizar nuevas acciones. Escanea un nuevo pallet o
              reprocésalo desde Logs.
            </p>
          </div>
        </div>
      )}

      {/* Banner: paso 2 — escanear código de producto del pallet */}
      {hasPallet && !palletProductValidated && (
        <div className="bg-amber-50 border-2 border-amber-400 rounded-lg px-5 py-3 mb-4 flex items-center space-x-3">
          <svg
            className="shrink-0 text-amber-500 w-6 h-6"
            fill="none"
            viewBox="0 0 24 24"
            stroke="currentColor"
            strokeWidth={2}
          >
            <path
              strokeLinecap="round"
              strokeLinejoin="round"
              d="M12 9v2m0 4h.01M10.29 3.86L1.82 18a2 2 0 001.71 3h16.94a2 2 0 001.71-3L13.71 3.86a2 2 0 00-3.42 0z"
            />
          </svg>
          <div>
            <p className="font-semibold text-amber-800 text-sm">
              Paso 2: Escanea el código de producto impreso en el pallet
            </p>
            <p className="text-xs text-amber-700 mt-0.5">
              Código esperado:&nbsp;
              <span className="font-mono font-bold">{expectedProductCode}</span>
            </p>
          </div>
        </div>
      )}
    </>
  );
}

export default PaletizationBanners;
