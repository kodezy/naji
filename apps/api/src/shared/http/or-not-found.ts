import { notFound } from "./app-error.js";

export function orNotFound<T>(row: T | null | undefined): T {
  if (!row) {
    throw notFound();
  }

  return row;
}
