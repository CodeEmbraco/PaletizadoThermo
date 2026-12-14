import { useEffect, useState } from "react";
import { useDispatch, useSelector } from "react-redux";
import {
  palletAmount as selectPalletAmount,
  setPalletAmount,
} from "../store/slice/orderSelectedSlice";

/**
 * Gestiona la edición en línea (doble clic) de la cantidad de unidades por pallet
 * manteniéndola sincronizada con el store de Redux.
 */
export function usePalletAmount(defaultAmount = 32) {
  const dispatch = useDispatch();
  const storedPalletAmount = useSelector(selectPalletAmount);

  const [isEditingPalletAmount, setIsEditingPalletAmount] = useState(false);
  const [editablePalletAmount, setEditablePalletAmount] = useState(defaultAmount);

  useEffect(() => {
    if (storedPalletAmount) {
      setEditablePalletAmount(storedPalletAmount);
    }
  }, [storedPalletAmount]);

  const handlePalletAmountDoubleClick = () => {
    setIsEditingPalletAmount(true);
  };

  const handlePalletAmountChange = (e) => {
    const raw = e.target.value;
    if (raw === "") {
      setEditablePalletAmount("");
      return;
    }
    const parsed = Number(raw);
    if (!Number.isNaN(parsed)) {
      setEditablePalletAmount(parsed);
      if (parsed >= 1) {
        dispatch(setPalletAmount(Math.floor(parsed)));
      }
    }
  };

  const commitPalletAmount = () => {
    setIsEditingPalletAmount(false);
    const parsed = Number(editablePalletAmount);
    const safeValue =
      !Number.isNaN(parsed) && parsed >= 1 ? Math.floor(parsed) : 1;
    setEditablePalletAmount(safeValue);
    dispatch(setPalletAmount(safeValue));
  };

  const handlePalletAmountBlur = () => {
    commitPalletAmount();
  };

  const handlePalletAmountKeyPress = (e) => {
    if (e.key === "Enter") {
      commitPalletAmount();
    }
  };

  return {
    palletAmount: storedPalletAmount,
    isEditingPalletAmount,
    editablePalletAmount,
    handlePalletAmountDoubleClick,
    handlePalletAmountChange,
    handlePalletAmountBlur,
    handlePalletAmountKeyPress,
  };
}
