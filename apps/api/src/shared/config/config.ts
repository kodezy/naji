export const APP_CONFIG = Symbol("APP_CONFIG");

const MIN_SECRET_LENGTH = 32;
const EXAMPLE_SECRET = "replace-me-with-a-random-string-of-32-or-more-chars";
const DEFAULT_API_PORT = 3000;
const DEFAULT_RATE_LIMIT_WINDOW_SEC = 60;
const DEFAULT_RATE_LIMIT_MAX = 300;
const DEFAULT_RATE_LIMIT_MCP_WINDOW_SEC = 60;
const DEFAULT_RATE_LIMIT_MCP_MAX = 1200;
const DEFAULT_RATE_LIMIT_AUTH_WINDOW_SEC = 60;
const DEFAULT_RATE_LIMIT_AUTH_MAX = 60;
const AUTH_SENSITIVE_WINDOW_SEC = 15 * 60;
const AUTH_SENSITIVE_MAX = 5;
const DEFAULT_OAUTH_ACCESS_TOKEN_TTL_SEC = 15 * 60;
const DEFAULT_ATTACHMENT_STORAGE_LIMIT_MB = 1024;
const BYTES_PER_MB = 1024 * 1024;
const MAIL_RETRY_DELAY_MS = 5_000;
const EXPORT_STALL_TIMEOUT_MS = 2 * 60_000;
const REALTIME_HEARTBEAT_MS = 25_000;
const REALTIME_LIFETIME_MS = 15 * 60_000;

type RateLimitConfig = {
  nestEnabled: boolean;
  authEnabled: boolean;
  ttlMs: number;
  limit: number;
  mcpTtlMs: number;
  mcpLimit: number;
  authWindowSec: number;
  authMax: number;
  authSensitiveWindowSec: number;
  authSensitiveMax: number;
};

type MailConfig = {
  host: string;
  port: number;
  secure: boolean;
  auth?: { user: string; pass: string };
  from: string;
  retryDelayMs: number;
};

type OAuthClientConfig = {
  clientId: string;
  clientSecret: string;
};

export type AppConfig = {
  nodeEnv: string;
  host: string;
  port: number;
  databaseUrl: string;
  redisUrl: string;
  authSecret: string;
  authUrl: string;
  trustedOrigins: string[];
  oauth: { accessTokenTtlSec: number };
  realtime: { heartbeatMs: number; lifetimeMs: number };
  export: { stallTimeoutMs: number };
  rateLimit: RateLimitConfig;
  mail: MailConfig;
  social: {
    google: OAuthClientConfig;
    discord: OAuthClientConfig;
  };
  s3: {
    bucket: string;
    region: string;
    accessKeyId: string;
    secretAccessKey: string;
    endpoint?: string;
    forcePathStyle: boolean;
  };
  attachments: { storageLimitBytes: number };
};

export function loadConfig(env: NodeJS.ProcessEnv): AppConfig {
  const problems: string[] = [];

  const nodeEnv = env.NODE_ENV || "development";
  const databaseUrl = requireValue(env, "DATABASE_URL", problems);
  const redisUrl = requireValue(env, "REDIS_URL", problems);
  const authSecret = requireValue(env, "BETTER_AUTH_SECRET", problems);
  const authUrl = requireValue(env, "BETTER_AUTH_URL", problems);
  const trustedOrigins = requireValue(env, "TRUSTED_ORIGINS", problems);
  const port = parsePort(env.API_PORT, "API_PORT", DEFAULT_API_PORT, problems);
  const windowSec = parseOptionalPositiveInt(
    env.RATE_LIMIT_WINDOW_SEC,
    DEFAULT_RATE_LIMIT_WINDOW_SEC,
    "RATE_LIMIT_WINDOW_SEC",
    problems,
  );
  const limit = parseOptionalPositiveInt(env.RATE_LIMIT_MAX, DEFAULT_RATE_LIMIT_MAX, "RATE_LIMIT_MAX", problems);
  const mcpWindowSec = parseOptionalPositiveInt(
    env.RATE_LIMIT_MCP_WINDOW_SEC,
    DEFAULT_RATE_LIMIT_MCP_WINDOW_SEC,
    "RATE_LIMIT_MCP_WINDOW_SEC",
    problems,
  );
  const mcpLimit = parseOptionalPositiveInt(
    env.RATE_LIMIT_MCP_MAX,
    DEFAULT_RATE_LIMIT_MCP_MAX,
    "RATE_LIMIT_MCP_MAX",
    problems,
  );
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
  const accessTokenTtlSec = parseOptionalPositiveInt(
    env.OAUTH_ACCESS_TOKEN_TTL_SEC,
    DEFAULT_OAUTH_ACCESS_TOKEN_TTL_SEC,
    "OAUTH_ACCESS_TOKEN_TTL_SEC",
    problems,
  );
  const mail = loadMailConfig(env, problems);
  const social = {
    google: loadOAuthClient(env, "GOOGLE", problems),
    discord: loadOAuthClient(env, "DISCORD", problems),
  };
  const bucket = requireValue(env, "S3_BUCKET", problems);
  const region = requireValue(env, "S3_REGION", problems);
  const accessKeyId = requireValue(env, "S3_ACCESS_KEY_ID", problems);
  const secretAccessKey = requireValue(env, "S3_SECRET_ACCESS_KEY", problems);
  const endpoint = env.S3_ENDPOINT?.trim() || undefined;
  const forcePathStyle = parseBoolean(env.S3_FORCE_PATH_STYLE, endpoint !== undefined, "S3_FORCE_PATH_STYLE", problems);
  const storageLimitMb = parseOptionalPositiveInt(
    env.ATTACHMENT_STORAGE_LIMIT_MB,
    DEFAULT_ATTACHMENT_STORAGE_LIMIT_MB,
    "ATTACHMENT_STORAGE_LIMIT_MB",
    problems,
  );

  if (authSecret && authSecret.length < MIN_SECRET_LENGTH) {
    problems.push(`BETTER_AUTH_SECRET (must be at least ${MIN_SECRET_LENGTH} characters)`);
  }

  if (nodeEnv === "production" && authSecret === EXAMPLE_SECRET) {
    problems.push("BETTER_AUTH_SECRET (must not be the value from .env.example)");
  }

  if (problems.length > 0) {
    throw new Error(`Invalid environment: ${problems.join(", ")}`);
  }

  return {
    nodeEnv,
    host: env.API_HOST || "localhost",
    port,
    databaseUrl,
    redisUrl,
    authSecret,
    authUrl,
    trustedOrigins: trustedOrigins.split(",").map((origin) => origin.trim()),
    oauth: { accessTokenTtlSec },
    realtime: { heartbeatMs: REALTIME_HEARTBEAT_MS, lifetimeMs: REALTIME_LIFETIME_MS },
    export: { stallTimeoutMs: EXPORT_STALL_TIMEOUT_MS },
    rateLimit: {
      nestEnabled: true,
      authEnabled: true,
      ttlMs: windowSec * 1000,
      limit,
      mcpTtlMs: mcpWindowSec * 1000,
      mcpLimit,
      authWindowSec,
      authMax,
      authSensitiveWindowSec: AUTH_SENSITIVE_WINDOW_SEC,
      authSensitiveMax: AUTH_SENSITIVE_MAX,
    },
    mail,
    social,
    s3: {
      bucket,
      region,
      accessKeyId,
      secretAccessKey,
      ...(endpoint === undefined ? {} : { endpoint }),
      forcePathStyle,
    },
    attachments: { storageLimitBytes: storageLimitMb * BYTES_PER_MB },
  };
}

function loadMailConfig(env: NodeJS.ProcessEnv, problems: string[]): MailConfig {
  const host = requireValue(env, "SMTP_HOST", problems);
  const port = parsePort(requireValue(env, "SMTP_PORT", problems), "SMTP_PORT", 0, problems);
  const secure = parseBoolean(requireValue(env, "SMTP_SECURE", problems), false, "SMTP_SECURE", problems);
  const from = requireValue(env, "MAIL_FROM", problems);
  const user = env.SMTP_USER?.trim() ?? "";
  const pass = env.SMTP_PASSWORD ?? "";

  if (Boolean(user) !== Boolean(pass)) {
    problems.push("SMTP_USER and SMTP_PASSWORD (set both or neither)");
  }

  return {
    host,
    port,
    secure,
    ...(user && pass ? { auth: { user, pass } } : {}),
    from,
    retryDelayMs: MAIL_RETRY_DELAY_MS,
  };
}

function loadOAuthClient(env: NodeJS.ProcessEnv, provider: string, problems: string[]): OAuthClientConfig {
  return {
    clientId: requireValue(env, `${provider}_CLIENT_ID`, problems),
    clientSecret: requireValue(env, `${provider}_CLIENT_SECRET`, problems),
  };
}

function requireValue(env: NodeJS.ProcessEnv, key: string, problems: string[]): string {
  const value = env[key] ?? "";

  if (!value) {
    problems.push(`${key} (missing)`);
  }

  return value;
}

function parsePort(raw: string | undefined, key: string, fallback: number, problems: string[]): number {
  if (!raw) {
    return fallback;
  }

  const port = Number(raw);

  if (!Number.isInteger(port) || port < 1 || port > 65535) {
    problems.push(`${key} (must be an integer between 1 and 65535)`);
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

function parseBoolean(raw: string | undefined, fallback: boolean, key: string, problems: string[]): boolean {
  if (!raw) {
    return fallback;
  }

  if (raw === "true") {
    return true;
  }

  if (raw === "false") {
    return false;
  }

  problems.push(`${key} (must be true or false)`);

  return fallback;
}
