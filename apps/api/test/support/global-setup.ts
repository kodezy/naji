import { execSync } from "node:child_process";

import { ensureTestObjectStorageEnv } from "./test-env.js";

export default function setup(): void {
  ensureTestObjectStorageEnv();

  const testDatabaseUrl = process.env.DATABASE_URL_TEST;

  if (!testDatabaseUrl) {
    throw new Error("DATABASE_URL_TEST is required to run tests");
  }

  execSync("pnpm --filter @naji/database db:deploy", {
    stdio: "inherit",
    env: { ...process.env, DATABASE_URL: testDatabaseUrl },
  });
}
