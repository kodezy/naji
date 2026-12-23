import { describe, expect, it } from "vitest";

import { PIECES } from "@/components/landing/loot/arrangement";
import { FLOAT_REACH, scatter } from "@/components/landing/loot/scatter";

const PAGES = [
  { stage: { width: 320, height: 404 }, text: { width: 288, height: 196 } },
  { stage: { width: 390, height: 368 }, text: { width: 358, height: 160 } },
  { stage: { width: 768, height: 432 }, text: { width: 576, height: 144 } },
  { stage: { width: 1024, height: 432 }, text: { width: 576, height: 144 } },
  { stage: { width: 1280, height: 432 }, text: { width: 860, height: 80 } },
  { stage: { width: 1440, height: 432 }, text: { width: 860, height: 80 } },
  { stage: { width: 2560, height: 432 }, text: { width: 860, height: 80 } },
];

describe.each(PAGES)("scatter on a $stage.width px page", ({ stage, text }) => {
  const places = scatter(PIECES, stage, text);

  it("finds a place for every piece", () => {
    expect(places).toHaveLength(PIECES.length);
  });

  it("keeps floating pieces off the text and inside the scene", () => {
    for (const { x, y, size } of places) {
      const reach = size / 2 + FLOAT_REACH;
      const beside = Math.abs(x) - reach >= text.width / 2;
      const aboveOrBelow = Math.abs(y) - reach >= text.height / 2;

      expect(beside || aboveOrBelow).toBe(true);
      expect(Math.abs(x) + reach).toBeLessThanOrEqual(stage.width / 2);
      expect(Math.abs(y) + reach).toBeLessThanOrEqual(stage.height / 2);
    }
  });

  it("keeps pieces off each other", () => {
    places.forEach((place, index) => {
      for (const other of places.slice(index + 1)) {
        expect(Math.hypot(place.x - other.x, place.y - other.y)).toBeGreaterThan((place.size + other.size) / 2);
      }
    });
  });
});
