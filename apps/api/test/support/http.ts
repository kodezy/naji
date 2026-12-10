import type { INestApplication } from "@nestjs/common";
import supertest from "supertest";

import { type AppConfig, loadConfig } from "../../src/app/config.js";
import { createApp } from "../../src/app/create-app.js";
import { ensureTestObjectStorageEnv } from "./test-env.js";

export const TEST_ORIGIN = "http://localhost:5173";

const WRITE_METHODS = ["post", "put", "patch", "delete"] as const;

export type TestAgent = ReturnType<typeof supertest.agent>;

export function loadTestConfig(): AppConfig {
  ensureTestObjectStorageEnv();

  const { S3_BUCKET, TEST_S3_BUCKET } = process.env;

  if (!TEST_S3_BUCKET || TEST_S3_BUCKET === S3_BUCKET) {
    throw new Error("TEST_S3_BUCKET is required and must not equal S3_BUCKET");
  }

  return loadConfig({
    BETTER_AUTH_SECRET: "test-secret-test-secret-test-secret-00",
    BETTER_AUTH_URL: TEST_ORIGIN,
    TRUSTED_ORIGINS: TEST_ORIGIN,
    ...process.env,
    DATABASE_URL: process.env.TEST_DATABASE_URL,
    S3_BUCKET: TEST_S3_BUCKET,
  });
}

export async function testApp(): Promise<{ app: INestApplication; http: TestAgent }> {
  const config = loadTestConfig();

  config.rateLimit.nestEnabled = false;
  config.rateLimit.authEnabled = false;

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

export function attach(
  agent: TestAgent,
  url: string,
  file: Buffer,
  options: { filename?: string; contentType?: string } = {},
) {
  return agent
    .post(url)
    .unset("Content-Type")
    .attach("file", file, {
      filename: options.filename ?? "photo.jpg",
      contentType: options.contentType ?? "image/jpeg",
    });
}

export function getBytes(agent: TestAgent, url: string) {
  return agent
    .get(url)
    .buffer(true)
    .parse((response, callback) => {
      const chunks: Buffer[] = [];

      response.on("data", (chunk: Buffer) => {
        chunks.push(chunk);
      });
      response.on("end", () => {
        callback(null, Buffer.concat(chunks));
      });
      response.on("error", (error: Error) => {
        callback(error, Buffer.alloc(0));
      });
    });
}
