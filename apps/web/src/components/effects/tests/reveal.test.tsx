import { render, screen } from "@testing-library/react";
import { afterEach, describe, expect, it, vi } from "vitest";

import { Reveal } from "@/components/effects/reveal";

describe("Reveal", () => {
  afterEach(() => vi.restoreAllMocks());

  it("does not move the content under reduced motion", () => {
    vi.spyOn(window, "matchMedia").mockImplementation(
      (query) =>
        ({
          matches: query.includes("prefers-reduced-motion"),
          media: query,
          addEventListener: () => undefined,
        }) as unknown as MediaQueryList,
    );

    render(<Reveal onScroll>Content</Reveal>);

    expect(screen.getByText("Content").style.transform).not.toContain("translate");
  });
});
