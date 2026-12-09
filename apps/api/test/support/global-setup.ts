import { execSync } from "node:child_process";

import { ensureTestObjectStorageEnv } from "./test-env.js";

export default function setup(): void {
  ensureTestObjectStorageEnv();

  const testDatabaseUrl = process.env.TEST_DATABASE_URL;

  if (!testDatabaseUrl) {
    throw new Error("TEST_DATABASE_URL is required to run tests");
  }

  execSync("pnpm --filter @naji/database db:deploy", {
    stdio: "inherit",
    env: { ...process.env, DATABASE_URL: testDatabaseUrl },
  });
}
