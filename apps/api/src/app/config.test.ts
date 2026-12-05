import { describe, expect, it } from "vitest";

import { loadConfig } from "./config.js";

const validEnv = {
  DATABASE_URL: "postgresql://u:p@localhost:5432/db",
  BETTER_AUTH_SECRET: "a".repeat(32),
  BETTER_AUTH_URL: "http://localhost:5173",
  TRUSTED_ORIGINS: "http://localhost:5173",
};

describe("loadConfig", () => {
  it("lists every missing required key", () => {
    expect(() => loadConfig({})).toThrow(/DATABASE_URL.*BETTER_AUTH_SECRET.*BETTER_AUTH_URL.*TRUSTED_ORIGINS/s);
  });

  it("rejects a secret shorter than 32 characters", () => {
    expect(() => loadConfig({ ...validEnv, BETTER_AUTH_SECRET: "short-secret" })).toThrow(/BETTER_AUTH_SECRET/);
  });

  it("splits trusted origins on commas", () => {
    expect(loadConfig({ ...validEnv, TRUSTED_ORIGINS: "a,b" }).trustedOrigins).toEqual(["a", "b"]);
  });

  it("applies defaults for node env, host, and port", () => {
    expect(loadConfig(validEnv)).toMatchObject({ nodeEnv: "development", host: "localhost", port: 3000 });
  });

  it("reads host and port from API_HOST and API_PORT", () => {
    expect(loadConfig({ ...validEnv, API_HOST: "0.0.0.0", API_PORT: "4000" })).toMatchObject({
      host: "0.0.0.0",
      port: 4000,
    });
  });

  it.each(["abc", "0", "65536", "3000.5"])("rejects invalid API_PORT %s", (port) => {
    expect(() => loadConfig({ ...validEnv, API_PORT: port })).toThrow(/API_PORT/);
  });
});
