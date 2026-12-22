export const SIDEBAR_OPEN_STORAGE_KEY = "naji.sidebar-open";

export function readStoredSidebarOpen(fallback: boolean): boolean {
  try {
    const stored = globalThis.localStorage.getItem(SIDEBAR_OPEN_STORAGE_KEY);

    return stored === null ? fallback : stored === "true";
  } catch {
    return fallback;
  }
}

export function persistSidebarOpen(open: boolean): void {
  try {
    globalThis.localStorage.setItem(SIDEBAR_OPEN_STORAGE_KEY, String(open));
  } catch {}
}
