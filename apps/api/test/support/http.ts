import type { INestApplication } from "@nestjs/common";
import supertest from "supertest";

import { loadConfig } from "../../src/app/config.js";
import { createApp } from "../../src/app/create-app.js";

export const TEST_ORIGIN = "http://localhost:5173";

const WRITE_METHODS = ["post", "put", "patch", "delete"] as const;

export type TestAgent = ReturnType<typeof supertest.agent>;

export async function testApp(): Promise<{ app: INestApplication; http: TestAgent }> {
  const config = loadConfig({
    BETTER_AUTH_SECRET: "test-secret-test-secret-test-secret-00",
    BETTER_AUTH_URL: TEST_ORIGIN,
    TRUSTED_ORIGINS: TEST_ORIGIN,
    ...process.env,
    DATABASE_URL: process.env.TEST_DATABASE_URL,
  });
  const app = await createApp(config);

  await app.init();

  return { app, http: newAgent(app) };
}

export function newAgent(app: INestApplication): TestAgent {
  const agent = supertest.agent(app.getHttpServer()).set("Origin", TEST_ORIGIN);

  for (const method of WRITE_METHODS) {
    const request = agent[method].bind(agent);

    agent[method] = (url: string) => request(url).set("Content-Type", "application/json");
  }

  return agent;
}
