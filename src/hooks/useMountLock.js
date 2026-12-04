import { useCallback, useEffect, useRef } from "react";

const DEFAULT_MOUNT_LOCK_TIMEOUT_MS = 30000;

/**
 * Candado de montaje con watchdog: garantiza que solo un componente se procese
 * a la vez (pruebas, genealogía, torque y POST) y libera el bloqueo si las
 * consultas nunca responden.
 */
export function useMountLock({
  onTimeout,
  timeoutMs = DEFAULT_MOUNT_LOCK_TIMEOUT_MS,
} = {}) {
  const mountingSerialRef = useRef(null);
  const mountLockTimerRef = useRef(null);
  const onTimeoutRef = useRef(onTimeout);
  onTimeoutRef.current = onTimeout;

  const releaseMountLock = useCallback(() => {
    mountingSerialRef.current = null;
    if (mountLockTimerRef.current) {
      clearTimeout(mountLockTimerRef.current);
      mountLockTimerRef.current = null;
    }
  }, []);

  const takeMountLock = useCallback(
    (serial) => {
      mountingSerialRef.current = serial;
      if (mountLockTimerRef.current) clearTimeout(mountLockTimerRef.current);
      mountLockTimerRef.current = setTimeout(() => {
        if (mountingSerialRef.current !== serial) return;
        mountingSerialRef.current = null;
        mountLockTimerRef.current = null;
        onTimeoutRef.current?.(serial);
      }, timeoutMs);
    },
    [timeoutMs]
  );

  useEffect(() => releaseMountLock, [releaseMountLock]);

  return {
    mountingSerialRef,
    takeMountLock,
    releaseMountLock,
  };
}
