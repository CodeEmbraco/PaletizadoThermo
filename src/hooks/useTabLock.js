import { useEffect, useRef, useState, useCallback } from "react";

function safeGetItem(storage, key) {
  try {
    return storage.getItem(key);
  } catch {
    return null;
  }
}

function safeSetItem(storage, key, value) {
  try {
    storage.setItem(key, value);
    return true;
  } catch {
    return false;
  }
}

function safeRemoveItem(storage, key) {
  try {
    storage.removeItem(key);
    return true;
  } catch {
    return false;
  }
}

function generateTabId() {
  if (typeof crypto !== "undefined" && crypto.randomUUID) {
    return crypto.randomUUID();
  }
  return `${Date.now()}-${Math.random().toString(36).slice(2, 10)}`;
}

function resolveOrCreateTabId(tabIdKey) {
  let tabId = safeGetItem(sessionStorage, tabIdKey);
  if (!tabId) {
    tabId = generateTabId();
    safeSetItem(sessionStorage, tabIdKey, tabId);
  }
  return tabId;
}

export function useTabLock(scope) {
  const ownerKey = `paletization_owner_${scope}`;
  const tabIdKey = `paletization_tab_id_${scope}`;
  const channelName = `paletization_lock_${scope}`;

  const tabIdRef = useRef(null);
  const channelRef = useRef(null);

  // Evaluar de forma síncrona en el primer render para evitar que PaletizationView
  // se monte fugazmente cuando la pestaña debe iniciar bloqueada.
  const [status, setStatus] = useState(() => {
    const tabId = resolveOrCreateTabId(tabIdKey);
    tabIdRef.current = tabId;
    const currentOwner = safeGetItem(localStorage, ownerKey);
    if (!currentOwner || currentOwner === tabId) {
      safeSetItem(localStorage, ownerKey, tabId);
      return "owner";
    }
    return "blocked";
  });

  useEffect(() => {
    const tabId = tabIdRef.current || resolveOrCreateTabId(tabIdKey);
    tabIdRef.current = tabId;

    const currentOwner = safeGetItem(localStorage, ownerKey);
    if (!currentOwner || currentOwner === tabId) {
      safeSetItem(localStorage, ownerKey, tabId);
      setStatus("owner");
    } else {
      setStatus("blocked");
    }

    const releaseOwnership = () => {
      if (safeGetItem(localStorage, ownerKey) === tabIdRef.current) {
        safeRemoveItem(localStorage, ownerKey);
      }
    };

    const handleStorage = (event) => {
      if (event.key !== ownerKey) return;
      if (event.newValue && event.newValue !== tabIdRef.current) {
        setStatus("blocked");
      }
    };

    window.addEventListener("pagehide", releaseOwnership);
    window.addEventListener("beforeunload", releaseOwnership);
    window.addEventListener("storage", handleStorage);

    if (typeof BroadcastChannel !== "undefined") {
      try {
        const channel = new BroadcastChannel(channelName);
        channel.onmessage = (event) => {
          const data = event.data;
          if (
            data &&
            data.type === "takeover" &&
            data.newOwner &&
            data.newOwner !== tabIdRef.current
          ) {
            setStatus("blocked");
          }
        };
        channelRef.current = channel;
      } catch {
        channelRef.current = null;
      }
    }

    return () => {
      window.removeEventListener("pagehide", releaseOwnership);
      window.removeEventListener("beforeunload", releaseOwnership);
      window.removeEventListener("storage", handleStorage);
      if (channelRef.current) {
        channelRef.current.close();
        channelRef.current = null;
      }
    };
  }, [ownerKey, tabIdKey, channelName]);

  const forceTakeover = useCallback(() => {
    const tabId = tabIdRef.current || resolveOrCreateTabId(tabIdKey);
    tabIdRef.current = tabId;
    if (!tabId) return;
    safeSetItem(localStorage, ownerKey, tabId);
    if (channelRef.current) {
      try {
        channelRef.current.postMessage({ type: "takeover", newOwner: tabId });
      } catch {
        /* ignore */
      }
    }
    setStatus("owner");
  }, [ownerKey, tabIdKey]);

  return { status, forceTakeover };
}
