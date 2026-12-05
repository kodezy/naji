import type { INestApplication } from "@nestjs/common";
import supertest from "supertest";
import { loadConfig } from "../../src/app/config.js";
import { createApp } from "../../src/app/create-app.js";

export async function testApp(): Promise<{ app: INestApplication; http: ReturnType<typeof supertest.agent> }> {
  const config = loadConfig({
    BETTER_AUTH_SECRET: "test-secret-test-secret-test-secret-00",
    BETTER_AUTH_URL: "http://localhost:5173",
    TRUSTED_ORIGINS: "http://localhost:5173",
    ...process.env,
    DATABASE_URL: process.env.TEST_DATABASE_URL,
  });
  const app = await createApp(config);

  await app.init();

  return { app, http: supertest.agent(app.getHttpServer()).set("Origin", "http://localhost:5173") };
}
