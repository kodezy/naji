import type { TFunction } from "i18next";

import enErrors from "@/shared/i18n/resources/en-US/errors.json";

type ErrorKey = keyof typeof enErrors;

export function isErrorKey(value: string): value is ErrorKey {
  return Object.hasOwn(enErrors, value);
}

export function translateError(t: TFunction<"errors">, value: string): string {
  return isErrorKey(value) ? t(value) : value;
}
