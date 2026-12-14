import CompressorMismatchModal from "../../components/CompressorMismatchModal";
import PalletProductMismatchModal from "../../components/PalletProductMismatchModal";
import DuplicateSerialModal from "../../components/DuplicateSerialModal";
import QrLabelValidationModal from "../../components/QrLabelValidationModal";
import TestErrorsModal from "./TestErrorsModal";

function PaletizationModals({
  modals,
  barcodeProduct,
  globalStatus,
  serviceStatuses,
  testResultsList,
}) {
  return (
    <>
      <CompressorMismatchModal
        open={modals.mismatch.open}
        onClose={modals.mismatch.onClose}
        expectedMaterial={modals.mismatch.info.expectedMaterial}
        scannedSerial={modals.mismatch.info.scannedSerial}
        expectedPrefix={modals.mismatch.info.expectedPrefix}
        scannedPrefix={modals.mismatch.info.scannedPrefix}
      />

      <PalletProductMismatchModal
        open={modals.palletProductMismatch.open}
        onClose={modals.palletProductMismatch.onClose}
        expectedProduct={modals.palletProductMismatch.info.expectedProduct}
        scannedProduct={modals.palletProductMismatch.info.scannedProduct}
      />

      <DuplicateSerialModal
        open={modals.duplicate.open}
        onClose={modals.duplicate.onClose}
        scannedSerial={modals.duplicate.info.scannedSerial}
        position={modals.duplicate.info.position}
        reason={modals.duplicate.info.reason}
      />

      <QrLabelValidationModal
        open={modals.qrValidation.state.open}
        onClose={modals.qrValidation.onClose}
        allOk={modals.qrValidation.state.allOk}
        serialNo={modals.qrValidation.state.serialNo}
        rows={modals.qrValidation.state.rows}
        errorMessage={modals.qrValidation.state.errorMessage}
      />

      <TestErrorsModal
        modalOpen={modals.testErrors.open}
        setModalOpen={modals.testErrors.setOpen}
        barcodeProduct={barcodeProduct}
        globalStatus={globalStatus}
        serviceStatuses={serviceStatuses}
        testResultsList={testResultsList}
      />
    </>
  );
}

export default PaletizationModals;
