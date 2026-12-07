export const OFFLINE_STORAGE_KEY = "smr-offline-mode";

export function hasOfflineUrlParam(search?: string): boolean {
  if (typeof window === "undefined" && search === undefined) return false;
  try {
    const raw = search !== undefined ? search : window.location.search;
    const sp = new URLSearchParams(raw);
    return sp.get("offline") === "1" || sp.get("basemap") === "luring";
  } catch {
    return false;
  }
}

export function readPersistedOfflineMode(): boolean {
  if (typeof window === "undefined") return false;
  try {
    return window.localStorage.getItem(OFFLINE_STORAGE_KEY) === "1";
  } catch {
    return false;
  }
}

export function setExplicitOfflineMode(enabled: boolean): void {
  if (typeof window === "undefined") return;
  try {
    if (enabled) {
      window.localStorage.setItem(OFFLINE_STORAGE_KEY, "1");
    } else {
      window.localStorage.removeItem(OFFLINE_STORAGE_KEY);
    }
    window.dispatchEvent(
      new CustomEvent("smr:offline-change", { detail: { offline: enabled } })
    );
  } catch {
    // Ignore storage restrictions
  }
}

export function syncOfflineFromUrl(): boolean {
  if (typeof window === "undefined") return false;
  try {
    const sp = new URLSearchParams(window.location.search);
    const offlineParam = sp.get("offline");
    const bmParam = sp.get("basemap");
    if (offlineParam === "1" || bmParam === "luring") {
      setExplicitOfflineMode(true);
      return true;
    }
    if (offlineParam === "0" || (bmParam && bmParam !== "luring")) {
      setExplicitOfflineMode(false);
      return false;
    }
  } catch {
    // Ignore URL parse errors
  }
  return readPersistedOfflineMode();
}

export function isExplicitOfflineActive(): boolean {
  if (typeof window === "undefined") return false;
  if (hasOfflineUrlParam()) return true;
  if (readPersistedOfflineMode()) return true;
  if (typeof navigator !== "undefined" && navigator.onLine === false) return true;
  return false;
}
