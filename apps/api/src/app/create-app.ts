import type { INestApplication } from "@nestjs/common";
import { NestFactory } from "@nestjs/core";
import type { NestExpressApplication } from "@nestjs/platform-express";
import { toNodeHandler } from "better-auth/node";
import express from "express";

import { AUTH, type Auth } from "../modules/auth/auth.js";
import { type AppConfig, loadConfig } from "../shared/config/config.js";
import type { MailSender } from "../shared/mail/mail.js";
import { AppModule } from "./app.module.js";

export async function createApp(
  config: AppConfig = loadConfig(process.env),
  mailSender?: MailSender,
): Promise<INestApplication> {
  const app = await NestFactory.create<NestExpressApplication>(AppModule.register(config, mailSender), {
    bodyParser: false,
  });

  app.enableShutdownHooks();
  app.set("trust proxy", 1);
  app.setGlobalPrefix("api");

  const authHandler = toNodeHandler(app.get<Auth>(AUTH));
  const server = app.getHttpAdapter().getInstance();

  server.all("/api/auth/*splat", authHandler);
  server.all("/.well-known/*splat", authHandler);
  app.use(express.json());

  return app;
}
