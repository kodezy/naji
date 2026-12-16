import { describe, expect, it } from "vitest";

import {
  applySidebarPointerMove,
  clampSidebarWidth,
  hasPointerDragged,
  parseStoredSidebarWidth,
  persistSidebarWidth,
  SIDEBAR_WIDTH_DEFAULT_PX,
  SIDEBAR_WIDTH_MAX_PX,
  SIDEBAR_WIDTH_MIN_PX,
  SIDEBAR_WIDTH_STORAGE_KEY,
  sidebarWidthCss,
} from "../sidebar-width";

describe("parseStoredSidebarWidth", () => {
  it("defaults when empty or garbage", () => {
    expect(parseStoredSidebarWidth(null)).toBe(SIDEBAR_WIDTH_DEFAULT_PX);
    expect(parseStoredSidebarWidth("")).toBe(SIDEBAR_WIDTH_DEFAULT_PX);
    expect(parseStoredSidebarWidth("wide")).toBe(SIDEBAR_WIDTH_DEFAULT_PX);
  });

  it("clamps a numeric stored value", () => {
    expect(parseStoredSidebarWidth("280")).toBe(280);
    expect(parseStoredSidebarWidth("80")).toBe(SIDEBAR_WIDTH_MIN_PX);
    expect(parseStoredSidebarWidth("900")).toBe(SIDEBAR_WIDTH_MAX_PX);
  });
});

describe("clampSidebarWidth", () => {
  it("keeps values inside 192–320", () => {
    expect(clampSidebarWidth(240)).toBe(240);
    expect(clampSidebarWidth(191.2)).toBe(SIDEBAR_WIDTH_MIN_PX);
    expect(clampSidebarWidth(320.8)).toBe(SIDEBAR_WIDTH_MAX_PX);
  });
});

describe("applySidebarPointerMove", () => {
  it("sets expanded width from the pointer", () => {
    expect(applySidebarPointerMove(280, 240)).toEqual({ open: true, width: 280 });
  });

  it("clamps at the max", () => {
    expect(applySidebarPointerMove(400, 240)).toEqual({ open: true, width: SIDEBAR_WIDTH_MAX_PX });
  });

  it("clamps at the min when still expanded", () => {
    expect(applySidebarPointerMove(160, 240)).toEqual({ open: true, width: SIDEBAR_WIDTH_MIN_PX });
  });

  it("collapses past the min overshoot and keeps the last expanded width", () => {
    expect(applySidebarPointerMove(144, 240)).toEqual({ open: false, width: 240 });
    expect(applySidebarPointerMove(40, 200)).toEqual({ open: false, width: 200 });
  });

  it("expands from a collapsed rail once the pointer clears the overshoot", () => {
    expect(applySidebarPointerMove(145, 240)).toEqual({ open: true, width: SIDEBAR_WIDTH_MIN_PX });
  });
});

describe("hasPointerDragged", () => {
  it("ignores movement under 5px", () => {
    expect(hasPointerDragged(240, 244)).toBe(false);
    expect(hasPointerDragged(240, 245)).toBe(true);
  });
});

describe("persistSidebarWidth", () => {
  it("writes a clamped pixel string", () => {
    const storage = {
      setItem: (_key: string, value: string) => {
        expect(_key).toBe(SIDEBAR_WIDTH_STORAGE_KEY);
        expect(value).toBe("320");
      },
    };

    expect(persistSidebarWidth(800, storage)).toBe(320);
  });
});

describe("sidebarWidthCss", () => {
  it("emits a pixel custom property value", () => {
    expect(sidebarWidthCss(280)).toBe("280px");
  });
});
