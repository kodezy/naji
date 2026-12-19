import { useSyncExternalStore } from "react";

import { withViewTransition } from "@/shared/motion/view-transition";
import { type ResolvedTheme, readSavedTheme, resolveTheme, saveTheme, type Theme } from "@/shared/theme/theme";

type Listener = () => void;

type Snapshot = { theme: Theme; resolved: ResolvedTheme };

const listeners = new Set<Listener>();

const systemQuery = window.matchMedia("(prefers-color-scheme: dark)");

let snapshot = createSnapshot(readSavedTheme());

function createSnapshot(theme: Theme): Snapshot {
  return { theme, resolved: resolveTheme(theme, systemQuery.matches) };
}

function applySnapshot(next: Snapshot): void {
  snapshot = next;
  document.documentElement.classList.toggle("dark", next.resolved === "dark");

  const themeColor = getComputedStyle(document.documentElement).getPropertyValue("--background").trim();

  document.querySelector('meta[name="theme-color"]')?.setAttribute("content", themeColor);

  for (const listener of listeners) {
    listener();
  }
}

function getSnapshot(): Snapshot {
  return snapshot;
}

function subscribeTheme(listener: Listener): () => void {
  listeners.add(listener);

  return () => {
    listeners.delete(listener);
  };
}

export function setTheme(theme: Theme): void {
  saveTheme(theme);
  withViewTransition("theme", () => {
    applySnapshot(createSnapshot(theme));
  });
}

export function useTheme(): Theme {
  return useSyncExternalStore(subscribeTheme, () => getSnapshot().theme);
}

export function useResolvedTheme(): ResolvedTheme {
  return useSyncExternalStore(subscribeTheme, () => getSnapshot().resolved);
}

systemQuery.addEventListener("change", () => {
  if (snapshot.theme === "system") {
    applySnapshot(createSnapshot("system"));
  }
});

applySnapshot(snapshot);
