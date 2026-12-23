import type { INestApplication } from "@nestjs/common";
import supertest from "supertest";

import { createApp } from "../../src/app/create-app.js";
import { type AppConfig, loadConfig } from "../../src/shared/config/config.js";
import { createOutbox, type Outbox } from "./outbox.js";
import { ensureTestStorageEnv } from "./test-env.js";

const TEST_ORIGIN = "http://localhost:5173";

const WRITE_METHODS = ["post", "put", "patch", "delete"] as const;

export type TestAgent = ReturnType<typeof supertest.agent>;

export function loadTestConfig(): AppConfig {
  ensureTestStorageEnv();

  const { S3_BUCKET, S3_BUCKET_TEST } = process.env;

  if (!S3_BUCKET_TEST || S3_BUCKET_TEST === S3_BUCKET) {
    throw new Error("S3_BUCKET_TEST is required and must not equal S3_BUCKET");
  }

  return loadConfig({
    BETTER_AUTH_SECRET: "test-secret-test-secret-test-secret-00",
    ...process.env,
    BETTER_AUTH_URL: TEST_ORIGIN,
    TRUSTED_ORIGINS: TEST_ORIGIN,
    DATABASE_URL: process.env.DATABASE_URL_TEST,
    REDIS_URL: process.env.REDIS_URL_TEST,
    S3_BUCKET: S3_BUCKET_TEST,
  });
}

export async function testApp(
  configure?: (config: AppConfig) => void,
): Promise<{ app: INestApplication; http: TestAgent; outbox: Outbox }> {
  const config = loadTestConfig();

  config.rateLimit.nestEnabled = false;
  config.rateLimit.authEnabled = false;
  configure?.(config);

  const outbox = createOutbox();
  const app = await createApp(config, outbox);

  await app.init();

  return { app, http: newAgent(app), outbox };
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
  options: { filename?: string; contentType?: string; operationId?: string } = {},
) {
  const request = agent.post(url).unset("Content-Type");

  if (options.operationId) {
    request.field("operationId", options.operationId);
  }

  return request.attach("file", file, {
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
