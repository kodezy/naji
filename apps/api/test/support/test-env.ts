export function ensureTestObjectStorageEnv(): void {
  process.env.S3_ENDPOINT ??= "http://127.0.0.1:9000";
  process.env.S3_FORCE_PATH_STYLE ??= "true";
  process.env.S3_BUCKET ??= "naji";
  process.env.S3_REGION ??= "us-east-1";
  process.env.S3_ACCESS_KEY_ID ??= "naji";
  process.env.S3_SECRET_ACCESS_KEY ??= "naji-minio-dev-secret";
  process.env.TEST_S3_BUCKET ??= "naji-test";
}
