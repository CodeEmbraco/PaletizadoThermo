import { useEffect, useRef } from "react";

const DEFAULT_END_KEYS = ["Enter"];

const IGNORED_KEYS = new Set([
  "Shift",
  "Control",
  "Alt",
  "Meta",
  "CapsLock",
  "Escape",
  "ArrowUp",
  "ArrowDown",
  "ArrowLeft",
  "ArrowRight",
  "Backspace",
  "Delete",
  "Tab",
  "Home",
  "End",
  "PageUp",
  "PageDown",
  "Insert",
  "NumLock",
  "ScrollLock",
  "Pause",
  "ContextMenu",
  "Dead",
  "Unidentified",
]);

/**
 * Hook nativo de detección de escáner de códigos de barras/QR por emulación de teclado (HID).
 * Reemplaza a `use-scan-detection` (deprecated y con peerDependency react ^16.11.0).
 */
export default function useScanDetection({
  onComplete,
  minLength = 3,
  maxCharDelayMs = 120,
  endKeys = DEFAULT_END_KEYS,
} = {}) {
  const onCompleteRef = useRef(onComplete);
  onCompleteRef.current = onComplete;

  useEffect(() => {
    let buffer = "";
    let lastKeyTime = 0;

    const resetBuffer = () => {
      buffer = "";
      lastKeyTime = 0;
    };

    const handleKeyDown = (event) => {
      const now = Date.now();
      const elapsed = lastKeyTime ? now - lastKeyTime : 0;

      if (endKeys.includes(event.key)) {
        if (buffer.length >= minLength && elapsed <= maxCharDelayMs) {
          const scanned = buffer;
          resetBuffer();
          onCompleteRef.current?.(scanned);
        } else {
          resetBuffer();
        }
        return;
      }

      if (IGNORED_KEYS.has(event.key) || event.ctrlKey || event.altKey || event.metaKey) {
        return;
      }

      // Solo aceptar caracteres imprimibles de longitud 1
      if (event.key.length !== 1) {
        return;
      }

      if (lastKeyTime && elapsed > maxCharDelayMs) {
        buffer = event.key;
      } else {
        buffer += event.key;
      }
      lastKeyTime = now;
    };

    document.addEventListener("keydown", handleKeyDown);
    return () => {
      document.removeEventListener("keydown", handleKeyDown);
    };
  }, [minLength, maxCharDelayMs, endKeys]);
}
