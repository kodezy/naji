import { afterEach, describe, expect, it, vi } from "vitest";

import { withViewTransition } from "../view-transition";

function installViewTransition(finished: Promise<void> = Promise.resolve()) {
  const startViewTransition = vi.fn((update: () => void) => {
    update();

    return {
      finished,
      ready: Promise.resolve(),
      updateCallbackDone: Promise.resolve(),
      skipTransition: () => undefined,
    };
  });

  Object.defineProperty(document, "startViewTransition", {
    configurable: true,
    value: startViewTransition,
    writable: true,
  });

  return startViewTransition;
}

function stubReducedMotion(reduced: boolean) {
  vi.stubGlobal("matchMedia", (query: string) => ({
    matches: reduced && query.includes("prefers-reduced-motion: reduce"),
    media: query,
    addEventListener: () => undefined,
    removeEventListener: () => undefined,
  }));
}

describe("withViewTransition", () => {
  afterEach(() => {
    Reflect.deleteProperty(document, "startViewTransition");
    delete document.documentElement.dataset.switch;
    vi.unstubAllGlobals();
  });

  it("runs the update inside one view transition and tags the switch while it plays", async () => {
    let finish: () => void = () => undefined;
    const startViewTransition = installViewTransition(new Promise<void>((resolve) => (finish = resolve)));
    const update = vi.fn();

    stubReducedMotion(false);
    withViewTransition("theme", update);

    expect(startViewTransition).toHaveBeenCalledTimes(1);
    expect(update).toHaveBeenCalledTimes(1);
    expect(document.documentElement.dataset.switch).toBe("theme");

    finish();
    await vi.waitFor(() => expect(document.documentElement.dataset.switch).toBeUndefined());
  });

  it("runs the update with no transition when the API is absent", () => {
    const update = vi.fn();

    stubReducedMotion(false);
    withViewTransition("locale", update);

    expect(update).toHaveBeenCalledTimes(1);
    expect(document.documentElement.dataset.switch).toBeUndefined();
  });

  it("runs the update with no transition under reduced motion", () => {
    const startViewTransition = installViewTransition();
    const update = vi.fn();

    stubReducedMotion(true);
    withViewTransition("locale", update);

    expect(startViewTransition).not.toHaveBeenCalled();
    expect(update).toHaveBeenCalledTimes(1);
    expect(document.documentElement.dataset.switch).toBeUndefined();
  });
});
