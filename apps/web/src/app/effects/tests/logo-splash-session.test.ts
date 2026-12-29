import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

import {
  hasSeenLogoSplash,
  LOGO_SPLASH_STORAGE_KEY,
  markLogoSplashSeen,
  resetLogoSplashPlay,
  shouldPlayLogoSplash,
} from "../logo-splash-session";

describe("logo-splash-session", () => {
  beforeEach(() => {
    window.history.replaceState(null, "", "/login");
    sessionStorage.clear();
    resetLogoSplashPlay();
  });

  afterEach(() => {
    window.history.replaceState(null, "", "/");
    resetLogoSplashPlay();
    vi.restoreAllMocks();
  });

  it("is unseen on a fresh session", () => {
    expect(hasSeenLogoSplash()).toBe(false);
  });

  it("is seen after markLogoSplashSeen", () => {
    markLogoSplashSeen();
    expect(hasSeenLogoSplash()).toBe(true);
    expect(sessionStorage.getItem(LOGO_SPLASH_STORAGE_KEY)).toBe("1");
  });

  it("skips the splash when sessionStorage throws", () => {
    vi.spyOn(Storage.prototype, "getItem").mockImplementation(() => {
      throw new Error("blocked");
    });
    expect(hasSeenLogoSplash()).toBe(true);
  });

  it("plays a fresh visit and keeps playing across remounts", () => {
    expect(shouldPlayLogoSplash()).toBe(true);
    expect(shouldPlayLogoSplash()).toBe(true);
  });

  it("does not play after the visit is marked and play is idle", () => {
    markLogoSplashSeen();
    expect(shouldPlayLogoSplash()).toBe(false);
  });
});
