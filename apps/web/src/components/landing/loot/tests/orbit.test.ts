import { describe, expect, it } from "vitest";

import { PIECES, WANDER } from "@/components/landing/loot/arrangement";
import { createOrbit } from "@/components/landing/loot/orbit";

const TURN = Array.from({ length: 180 }, (_, step) => step / 180);
const PAGES = [
  { width: 320, height: 404, contentHeight: 196, contentWidth: 288 },
  { width: 390, height: 368, contentHeight: 160, contentWidth: 358 },
  { width: 768, height: 432, contentHeight: 144, contentWidth: 420 },
  { width: 1024, height: 432, contentHeight: 144, contentWidth: 420 },
  { width: 1280, height: 432, contentHeight: 80, contentWidth: 780 },
  { width: 1440, height: 432, contentHeight: 80, contentWidth: 780 },
];

const TEXT_CLEARANCE = 5;

describe("createOrbit", () => {
  it.each(PAGES)("keeps clear of the text of a $width px page", ({ contentWidth, ...stage }) => {
    const orbit = createOrbit(stage);

    for (const piece of PIECES) {
      for (const drift of [-1, 0, 1]) {
        for (const progress of TURN) {
          const { x, y, size } = orbit(progress, piece.size, drift);
          const beside = Math.abs(x) - size / 2 >= contentWidth / 2 + TEXT_CLEARANCE;
          const aboveOrBelow = Math.abs(y) - size / 2 >= stage.contentHeight / 2 + TEXT_CLEARANCE;

          expect(beside || aboveOrBelow).toBe(true);
          expect(Math.abs(y) + size / 2).toBeLessThanOrEqual(stage.height / 2);
        }
      }
    }
  });

  it.each(PAGES)("keeps pieces off each other on a $width px page", (stage) => {
    const orbit = createOrbit(stage);

    for (const progress of TURN) {
      const places = PIECES.map(({ at, size, drift }) =>
        [-WANDER, 0, WANDER].map((wander) => orbit(at + progress, size, drift + wander)),
      );

      places.forEach((reach, index) => {
        for (const place of reach) {
          for (const other of places.slice(index + 1).flat()) {
            expect(Math.hypot(place.x - other.x, place.y - other.y)).toBeGreaterThan((place.size + other.size) / 2);
          }
        }
      });
    }
  });

  it("shows pieces larger, brighter, and nearer below the text than above it", () => {
    const orbit = createOrbit({ width: 1440, height: 520, contentHeight: 232 });
    const above = orbit(0.25, 0.8, 0);
    const below = orbit(0.75, 0.8, 0);

    expect(above.y).toBeGreaterThan(0);
    expect(below.y).toBeLessThan(0);
    expect(below.size).toBeGreaterThan(above.size);
    expect(below.light).toBeGreaterThan(above.light);
    expect(below.z).toBeGreaterThan(above.z);
  });
});
