export function ensureTestStorageEnv(): void {
  process.env.S3_ENDPOINT ??= "http://127.0.0.1:9000";
  process.env.S3_FORCE_PATH_STYLE ??= "true";
  process.env.S3_BUCKET ??= "naji";
  process.env.S3_REGION ??= "us-east-1";
  process.env.S3_ACCESS_KEY_ID ??= "naji";
  process.env.S3_SECRET_ACCESS_KEY ??= "naji-minio-dev-secret";
  process.env.S3_BUCKET_TEST ??= "naji-test";
  process.env.SMTP_HOST ??= "localhost";
  process.env.SMTP_PORT ??= "1025";
  process.env.SMTP_SECURE ??= "false";
  process.env.MAIL_FROM ??= "Naji <no-reply@naji.test>";
  process.env.GOOGLE_CLIENT_ID ??= "google-test-id";
  process.env.GOOGLE_CLIENT_SECRET ??= "google-test-secret";
  process.env.DISCORD_CLIENT_ID ??= "discord-test-id";
  process.env.DISCORD_CLIENT_SECRET ??= "discord-test-secret";
}
