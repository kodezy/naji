import "@testing-library/jest-dom/vitest";
import { afterEach, beforeEach } from "vitest";

import "./match-media";
import "@/shared/i18n/i18n";
import { setLocale } from "@/shared/i18n/store";
import { setTheme } from "@/shared/theme/store";

beforeEach(() => {
  localStorage.clear();
  setLocale("en-US");
  setTheme("system");
});

afterEach(() => {
  localStorage.clear();
});

Element.prototype.hasPointerCapture ??= () => false;
Element.prototype.setPointerCapture ??= () => undefined;
Element.prototype.releasePointerCapture ??= () => undefined;
Element.prototype.scrollIntoView ??= () => undefined;

globalThis.ResizeObserver ??= class {
  observe = () => undefined;
  unobserve = () => undefined;
  disconnect = () => undefined;
};

globalThis.IntersectionObserver ??= class {
  root = null;
  rootMargin = "";
  scrollMargin = "";
  thresholds = [];
  observe = () => undefined;
  unobserve = () => undefined;
  disconnect = () => undefined;
  takeRecords = () => [];
};
