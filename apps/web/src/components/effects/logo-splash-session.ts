export const LOGO_SPLASH_STORAGE_KEY = "naji.logo-splash.seen";

export function hasSeenLogoSplash(): boolean {
  try {
    return sessionStorage.getItem(LOGO_SPLASH_STORAGE_KEY) === "1";
  } catch {
    return true;
  }
}

export function markLogoSplashSeen(): void {
  try {
    sessionStorage.setItem(LOGO_SPLASH_STORAGE_KEY, "1");
  } catch {}
}

export function shouldPlayLogoSplash(): boolean {
  if (playPhase === "playing") {
    return true;
  }

  if (hasSeenLogoSplash()) {
    return false;
  }

  playPhase = "playing";

  return true;
}

export function finishLogoSplashPlay(): void {
  playPhase = "done";
}

export function resetLogoSplashPlay(): void {
  playPhase = "idle";
}

type PlayPhase = "idle" | "playing" | "done";

let playPhase: PlayPhase = "idle";
