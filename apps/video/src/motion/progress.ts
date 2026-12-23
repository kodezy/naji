import { Easing, interpolate } from "remotion";

const ARRIVE = Easing.bezier(0.22, 1, 0.36, 1);
const MOVE = Easing.bezier(0.6, 0, 0.15, 1);

export function arrival(frame: number, start: number, duration = 40): number {
  return progress(frame, start, duration, ARRIVE);
}

export function movement(frame: number, start: number, duration = 46): number {
  return progress(frame, start, duration, MOVE);
}

function progress(frame: number, start: number, duration: number, easing: (value: number) => number): number {
  return interpolate(frame, [start, start + duration], [0, 1], {
    easing,
    extrapolateLeft: "clamp",
    extrapolateRight: "clamp",
  });
}
