import { movement } from "../motion/progress";
import { RESULTS_AT, SPLIT_AT } from "./script";

export function splitProgress(frame: number): number {
  return movement(frame, SPLIT_AT) - movement(frame, RESULTS_AT);
}
