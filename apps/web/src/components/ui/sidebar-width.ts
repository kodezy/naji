export const SIDEBAR_WIDTH_DEFAULT_PX = 240;
export const SIDEBAR_WIDTH_MIN_PX = 192;
export const SIDEBAR_WIDTH_MAX_PX = 320;
export const SIDEBAR_WIDTH_ICON = "3rem";
export const SIDEBAR_WIDTH_MOBILE = "18rem";
export const SIDEBAR_WIDTH_STORAGE_KEY = "naji.sidebar-width";
export const SIDEBAR_DRAG_CLICK_PX = 5;
export const SIDEBAR_COLLAPSE_OVERSHOOT_PX = 48;

export function clampSidebarWidth(px: number): number {
  return Math.min(SIDEBAR_WIDTH_MAX_PX, Math.max(SIDEBAR_WIDTH_MIN_PX, Math.round(px)));
}

export function parseStoredSidebarWidth(raw: string | null): number {
  if (raw == null || raw === "") {
    return SIDEBAR_WIDTH_DEFAULT_PX;
  }

  const parsed = Number.parseFloat(raw);

  if (!Number.isFinite(parsed)) {
    return SIDEBAR_WIDTH_DEFAULT_PX;
  }

  return clampSidebarWidth(parsed);
}

export function readStoredSidebarWidth(storage?: Pick<Storage, "getItem">): number {
  try {
    const source = storage ?? globalThis.localStorage;

    return parseStoredSidebarWidth(source.getItem(SIDEBAR_WIDTH_STORAGE_KEY));
  } catch {
    return SIDEBAR_WIDTH_DEFAULT_PX;
  }
}

export function persistSidebarWidth(px: number, storage?: Pick<Storage, "setItem">): number {
  const next = clampSidebarWidth(px);

  try {
    const target = storage ?? globalThis.localStorage;
    target.setItem(SIDEBAR_WIDTH_STORAGE_KEY, String(next));
  } catch {
    return next;
  }

  return next;
}

export function sidebarWidthCss(px: number): string {
  return `${clampSidebarWidth(px)}px`;
}

export function hasPointerDragged(startX: number, clientX: number): boolean {
  return Math.abs(clientX - startX) >= SIDEBAR_DRAG_CLICK_PX;
}

export function applySidebarPointerMove(clientX: number, lastExpandedWidth: number): { open: boolean; width: number } {
  if (clientX <= SIDEBAR_WIDTH_MIN_PX - SIDEBAR_COLLAPSE_OVERSHOOT_PX) {
    return { open: false, width: lastExpandedWidth };
  }

  return { open: true, width: clampSidebarWidth(clientX) };
}
