import { afterEach, describe, expect, it, vi } from "vitest";

import { LOGO_TARGET_ATTRIBUTE, measureLogoFlight } from "@/components/effects/logo-splash-flight";

function rectOf(left: number, top: number, size: number) {
  return { left, top, width: size, height: size } as DOMRect;
}

function createTarget() {
  const target = document.createElement("img");
  target.setAttribute(LOGO_TARGET_ATTRIBUTE, "");
  document.body.append(target);

  return target;
}

describe("measureLogoFlight", () => {
  afterEach(() => {
    document.body.replaceChildren();
    vi.restoreAllMocks();
  });

  it("returns null without a target", () => {
    const mark = document.createElement("div");

    expect(measureLogoFlight(mark)).toBeNull();
  });

  it("returns null without a mark", () => {
    createTarget();

    expect(measureLogoFlight(null)).toBeNull();
  });

  it("returns null when the target is not laid out", () => {
    const mark = document.createElement("div");
    createTarget();

    vi.spyOn(mark, "getBoundingClientRect").mockReturnValue(rectOf(300, 200, 192));

    expect(measureLogoFlight(mark)).toBeNull();
  });

  it("maps the mark center onto the target center and scales to its width", () => {
    const mark = document.createElement("div");
    const target = createTarget();

    vi.spyOn(mark, "getBoundingClientRect").mockReturnValue(rectOf(300, 200, 192));
    vi.spyOn(target, "getBoundingClientRect").mockReturnValue(rectOf(20, 12, 24));

    expect(measureLogoFlight(mark)).toEqual({ x: 32 - 396, y: 24 - 296, scale: 24 / 192 });
  });
});
