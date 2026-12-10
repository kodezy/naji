type RateLimitConfig = {
  nestEnabled: boolean;
  authEnabled: boolean;
  ttlMs: number;
  limit: number;
  authWindowSec: number;
  authMax: number;
  authSensitiveWindowSec: number;
  authSensitiveMax: number;
};

export type AppConfig = {
  nodeEnv: string;
  host: string;
  port: number;
  databaseUrl: string;
  authSecret: string;
  authUrl: string;
  trustedOrigins: string[];
  rateLimit: RateLimitConfig;
  s3: {
    bucket: string;
    region: string;
    accessKeyId: string;
    secretAccessKey: string;
    endpoint?: string;
    forcePathStyle: boolean;
  };
};

export const APP_CONFIG = Symbol("APP_CONFIG");

const MIN_SECRET_LENGTH = 32;
const DEFAULT_RATE_LIMIT_WINDOW_SEC = 60;
const DEFAULT_RATE_LIMIT_MAX = 300;
const DEFAULT_RATE_LIMIT_AUTH_WINDOW_SEC = 60;
const DEFAULT_RATE_LIMIT_AUTH_MAX = 60;
const DEFAULT_AUTH_SENSITIVE_WINDOW_SEC = 15 * 60;
const DEFAULT_AUTH_SENSITIVE_MAX = 5;

export function loadConfig(env: NodeJS.ProcessEnv): AppConfig {
  const problems: string[] = [];

  const databaseUrl = requireValue(env, "DATABASE_URL", problems);
  const authSecret = requireValue(env, "BETTER_AUTH_SECRET", problems);
  const authUrl = requireValue(env, "BETTER_AUTH_URL", problems);
  const trustedOrigins = requireValue(env, "TRUSTED_ORIGINS", problems);
  const port = parsePort(env.API_PORT, problems);
  const windowSec = parseOptionalPositiveInt(
    env.RATE_LIMIT_WINDOW_SEC,
    DEFAULT_RATE_LIMIT_WINDOW_SEC,
    "RATE_LIMIT_WINDOW_SEC",
    problems,
  );
  const limit = parseOptionalPositiveInt(env.RATE_LIMIT_MAX, DEFAULT_RATE_LIMIT_MAX, "RATE_LIMIT_MAX", problems);
  const authWindowSec = parseOptionalPositiveInt(
    env.RATE_LIMIT_AUTH_WINDOW_SEC,
    DEFAULT_RATE_LIMIT_AUTH_WINDOW_SEC,
    "RATE_LIMIT_AUTH_WINDOW_SEC",
    problems,
  );
  const authMax = parseOptionalPositiveInt(
    env.RATE_LIMIT_AUTH_MAX,
    DEFAULT_RATE_LIMIT_AUTH_MAX,
    "RATE_LIMIT_AUTH_MAX",
    problems,
  );
  const bucket = requireValue(env, "S3_BUCKET", problems);
  const region = requireValue(env, "S3_REGION", problems);
  const accessKeyId = requireValue(env, "S3_ACCESS_KEY_ID", problems);
  const secretAccessKey = requireValue(env, "S3_SECRET_ACCESS_KEY", problems);
  const endpoint = env.S3_ENDPOINT?.trim() || undefined;
  const forcePathStyle = parseForcePathStyle(env.S3_FORCE_PATH_STYLE, endpoint !== undefined, problems);

  if (authSecret && authSecret.length < MIN_SECRET_LENGTH) {
    problems.push(`BETTER_AUTH_SECRET (must be at least ${MIN_SECRET_LENGTH} characters)`);
  }

  if (problems.length > 0) {
    throw new Error(`Invalid environment: ${problems.join(", ")}`);
  }

  return {
    nodeEnv: env.NODE_ENV || "development",
    host: env.API_HOST || "localhost",
    port,
    databaseUrl: databaseUrl as string,
    authSecret: authSecret as string,
    authUrl: authUrl as string,
    trustedOrigins: (trustedOrigins as string).split(",").map((origin) => origin.trim()),
    rateLimit: {
      nestEnabled: true,
      authEnabled: true,
      ttlMs: windowSec * 1000,
      limit,
      authWindowSec,
      authMax,
      authSensitiveWindowSec: DEFAULT_AUTH_SENSITIVE_WINDOW_SEC,
      authSensitiveMax: DEFAULT_AUTH_SENSITIVE_MAX,
    },
    s3: {
      bucket: bucket as string,
      region: region as string,
      accessKeyId: accessKeyId as string,
      secretAccessKey: secretAccessKey as string,
      ...(endpoint === undefined ? {} : { endpoint }),
      forcePathStyle,
    },
  };
}

function requireValue(env: NodeJS.ProcessEnv, key: string, problems: string[]): string | undefined {
  const value = env[key];

  if (!value) {
    problems.push(`${key} (missing)`);
  }

  return value || undefined;
}

function parsePort(raw: string | undefined, problems: string[]): number {
  if (!raw) {
    return 3000;
  }

  const port = Number(raw);

  if (!Number.isInteger(port) || port < 1 || port > 65535) {
    problems.push("API_PORT (must be an integer between 1 and 65535)");
  }

  return port;
}

function parseOptionalPositiveInt(raw: string | undefined, fallback: number, key: string, problems: string[]): number {
  if (!raw) {
    return fallback;
  }

  const value = Number(raw);

  if (!Number.isInteger(value) || value < 1) {
    problems.push(`${key} (must be a positive integer)`);
  }

  return value;
}

function parseForcePathStyle(raw: string | undefined, hasEndpoint: boolean, problems: string[]): boolean {
  if (!raw) {
    return hasEndpoint;
  }

  if (raw === "true") {
    return true;
  }

  if (raw === "false") {
    return false;
  }

  problems.push("S3_FORCE_PATH_STYLE (must be true or false)");

  return hasEndpoint;
}
