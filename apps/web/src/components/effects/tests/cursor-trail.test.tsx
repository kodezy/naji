import { render } from "@testing-library/react";
import { afterEach, describe, expect, it, vi } from "vitest";

import { CursorTrail } from "@/components/effects/cursor-trail";

function mockMedia(matching: (query: string) => boolean) {
  vi.spyOn(window, "matchMedia").mockImplementation(
    (query) => ({ matches: matching(query), media: query }) as MediaQueryList,
  );
}

describe("CursorTrail", () => {
  afterEach(() => vi.restoreAllMocks());

  it("renders a decorative canvas hidden from assistive technology", () => {
    mockMedia(() => false);

    const { container } = render(<CursorTrail />);

    expect(container.querySelector("canvas")).toHaveAttribute("aria-hidden", "true");
  });

  it("does not listen to the pointer under reduced motion", () => {
    mockMedia((query) => query.includes("prefers-reduced-motion"));

    const listen = vi.spyOn(window, "addEventListener");

    render(<CursorTrail />);

    expect(listen).not.toHaveBeenCalledWith("pointermove", expect.anything(), expect.anything());
  });
});
