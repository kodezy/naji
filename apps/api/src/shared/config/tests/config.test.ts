import { readFileSync } from "node:fs";
import { parseEnv } from "node:util";

import { describe, expect, it } from "vitest";

import { loadConfig } from "../config.js";

const validEnv = {
  DATABASE_URL: "postgresql://u:p@localhost:5432/db",
  REDIS_URL: "redis://localhost:6379",
  BETTER_AUTH_SECRET: "a".repeat(32),
  BETTER_AUTH_URL: "http://localhost:5173",
  TRUSTED_ORIGINS: "http://localhost:5173",
  S3_BUCKET: "naji",
  S3_REGION: "us-east-1",
  S3_ACCESS_KEY_ID: "naji",
  S3_SECRET_ACCESS_KEY: "naji-minio-dev-secret",
  SMTP_HOST: "localhost",
  SMTP_PORT: "1025",
  SMTP_SECURE: "false",
  MAIL_FROM: "Naji <no-reply@naji.dev>",
  GOOGLE_CLIENT_ID: "google-id",
  GOOGLE_CLIENT_SECRET: "google-secret",
  DISCORD_CLIENT_ID: "discord-id",
  DISCORD_CLIENT_SECRET: "discord-secret",
};

describe("loadConfig", () => {
  it("lists every missing required key", () => {
    expect(() => loadConfig({})).toThrow(
      /DATABASE_URL.*REDIS_URL.*BETTER_AUTH_SECRET.*BETTER_AUTH_URL.*TRUSTED_ORIGINS.*SMTP_HOST.*SMTP_PORT.*SMTP_SECURE.*MAIL_FROM.*GOOGLE_CLIENT_ID.*GOOGLE_CLIENT_SECRET.*DISCORD_CLIENT_ID.*DISCORD_CLIENT_SECRET.*S3_BUCKET.*S3_REGION.*S3_ACCESS_KEY_ID.*S3_SECRET_ACCESS_KEY/s,
    );
  });

  it("reads the Google and Discord OAuth clients", () => {
    expect(loadConfig(validEnv).social).toEqual({
      google: { clientId: "google-id", clientSecret: "google-secret" },
      discord: { clientId: "discord-id", clientSecret: "discord-secret" },
    });
  });

  it("rejects a secret shorter than 32 characters", () => {
    expect(() => loadConfig({ ...validEnv, BETTER_AUTH_SECRET: "short-secret" })).toThrow(/BETTER_AUTH_SECRET/);
  });

  it("rejects the secret from .env.example in production only", () => {
    const example = parseEnv(readFileSync(new URL("../../../../../../.env.example", import.meta.url), "utf8"));
    const env = { ...validEnv, BETTER_AUTH_SECRET: example.BETTER_AUTH_SECRET };

    expect(() => loadConfig({ ...env, NODE_ENV: "production" })).toThrow(/BETTER_AUTH_SECRET.*\.env\.example/);
    expect(loadConfig({ ...env, NODE_ENV: "development" }).nodeEnv).toBe("development");
    expect(loadConfig({ ...validEnv, NODE_ENV: "production" }).nodeEnv).toBe("production");
  });

  it("splits trusted origins on commas", () => {
    expect(loadConfig({ ...validEnv, TRUSTED_ORIGINS: "a,b" }).trustedOrigins).toEqual(["a", "b"]);
  });

  it("applies defaults for node env, host, and port", () => {
    expect(loadConfig(validEnv)).toMatchObject({ nodeEnv: "development", host: "localhost", port: 3000 });
  });

  it("defaults the OAuth access token lifetime to 15 minutes and reads OAUTH_ACCESS_TOKEN_TTL_SEC", () => {
    expect(loadConfig(validEnv).oauth.accessTokenTtlSec).toBe(900);
    expect(loadConfig({ ...validEnv, OAUTH_ACCESS_TOKEN_TTL_SEC: "60" }).oauth.accessTokenTtlSec).toBe(60);
    expect(() => loadConfig({ ...validEnv, OAUTH_ACCESS_TOKEN_TTL_SEC: "0" })).toThrow(/OAUTH_ACCESS_TOKEN_TTL_SEC/);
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

  it("applies rate-limit defaults when the optional env keys are absent", () => {
    expect(loadConfig(validEnv).rateLimit).toEqual({
      nestEnabled: true,
      authEnabled: true,
      ttlMs: 60_000,
      limit: 300,
      mcpTtlMs: 60_000,
      mcpLimit: 1200,
      authWindowSec: 60,
      authMax: 60,
      authSensitiveWindowSec: 900,
      authSensitiveMax: 5,
    });
  });

  it("reads the MCP bucket from RATE_LIMIT_MCP_WINDOW_SEC and RATE_LIMIT_MCP_MAX", () => {
    expect(
      loadConfig({ ...validEnv, RATE_LIMIT_MCP_WINDOW_SEC: "10", RATE_LIMIT_MCP_MAX: "7" }).rateLimit,
    ).toMatchObject({ mcpTtlMs: 10_000, mcpLimit: 7 });
    expect(() => loadConfig({ ...validEnv, RATE_LIMIT_MCP_MAX: "0" })).toThrow(/RATE_LIMIT_MCP_MAX/);
  });

  it("reads RATE_LIMIT_MAX from the environment", () => {
    expect(loadConfig({ ...validEnv, RATE_LIMIT_MAX: "2" }).rateLimit.limit).toBe(2);
  });

  it("reads rate-limit windows in seconds and converts the Nest window to milliseconds", () => {
    expect(
      loadConfig({
        ...validEnv,
        RATE_LIMIT_WINDOW_SEC: "5",
        RATE_LIMIT_AUTH_WINDOW_SEC: "30",
        RATE_LIMIT_AUTH_MAX: "10",
      }).rateLimit,
    ).toMatchObject({ ttlMs: 5000, authWindowSec: 30, authMax: 10 });
  });

  it("defaults the attachment storage limit to 1 GiB and reads ATTACHMENT_STORAGE_LIMIT_MB", () => {
    const limitOf = (value?: string) =>
      loadConfig({ ...validEnv, ATTACHMENT_STORAGE_LIMIT_MB: value }).attachments.storageLimitBytes;

    expect(limitOf()).toBe(1024 * 1024 * 1024);
    expect(limitOf("")).toBe(1024 * 1024 * 1024);
    expect(limitOf("250")).toBe(250 * 1024 * 1024);
    expect(() => limitOf("0")).toThrow(/ATTACHMENT_STORAGE_LIMIT_MB/);
  });

  it("defaults forcePathStyle to false when no endpoint is set", () => {
    expect(loadConfig(validEnv).s3).toMatchObject({
      bucket: "naji",
      region: "us-east-1",
      accessKeyId: "naji",
      secretAccessKey: "naji-minio-dev-secret",
      forcePathStyle: false,
    });
    expect(loadConfig(validEnv).s3.endpoint).toBeUndefined();
  });

  it("defaults forcePathStyle to true when an endpoint is set", () => {
    expect(loadConfig({ ...validEnv, S3_ENDPOINT: "http://127.0.0.1:9000" }).s3).toMatchObject({
      endpoint: "http://127.0.0.1:9000",
      forcePathStyle: true,
    });
  });

  it("honors S3_FORCE_PATH_STYLE over the endpoint default", () => {
    expect(
      loadConfig({ ...validEnv, S3_ENDPOINT: "http://127.0.0.1:9000", S3_FORCE_PATH_STYLE: "false" }).s3.forcePathStyle,
    ).toBe(false);
    expect(loadConfig({ ...validEnv, S3_FORCE_PATH_STYLE: "true" }).s3.forcePathStyle).toBe(true);
  });

  it("reads the SMTP settings and the sender", () => {
    expect(loadConfig(validEnv).mail).toEqual({
      host: "localhost",
      port: 1025,
      secure: false,
      from: "Naji <no-reply@naji.dev>",
      retryDelayMs: 5_000,
    });
  });

  it("enables SMTP authentication only with a user and a password", () => {
    expect(loadConfig({ ...validEnv, SMTP_USER: "resend", SMTP_PASSWORD: "key" }).mail.auth).toEqual({
      user: "resend",
      pass: "key",
    });
    expect(() => loadConfig({ ...validEnv, SMTP_USER: "resend" })).toThrow(/SMTP_USER and SMTP_PASSWORD/);
    expect(() => loadConfig({ ...validEnv, SMTP_PASSWORD: "key" })).toThrow(/SMTP_USER and SMTP_PASSWORD/);
  });

  it.each(["abc", "0", "65536"])("rejects invalid SMTP_PORT %s", (port) => {
    expect(() => loadConfig({ ...validEnv, SMTP_PORT: port })).toThrow(/SMTP_PORT/);
  });

  it("rejects an SMTP_SECURE that is not true or false", () => {
    expect(() => loadConfig({ ...validEnv, SMTP_SECURE: "yes" })).toThrow(/SMTP_SECURE/);
  });
});
