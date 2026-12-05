import { render } from "@testing-library/react";
import { afterEach, describe, expect, it, vi } from "vitest";

import { CardGlow } from "@/components/effects/card-glow";

function mockMedia(matching: (query: string) => boolean) {
  vi.spyOn(window, "matchMedia").mockImplementation(
    (query) => ({ matches: matching(query), media: query }) as MediaQueryList,
  );
}

describe("CardGlow", () => {
  afterEach(() => vi.restoreAllMocks());

  it("does not listen to the pointer on touch devices", () => {
    mockMedia(() => false);

    const listen = vi.spyOn(window, "addEventListener");

    render(<CardGlow />);

    expect(listen).not.toHaveBeenCalledWith("pointermove", expect.anything(), expect.anything());
  });

  it("does not listen to the pointer under reduced motion", () => {
    mockMedia((query) => query.includes("prefers-reduced-motion") || query.includes("pointer: fine"));

    const listen = vi.spyOn(window, "addEventListener");

    render(<CardGlow />);

    expect(listen).not.toHaveBeenCalledWith("pointermove", expect.anything(), expect.anything());
  });
});
