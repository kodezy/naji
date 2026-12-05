import type { INestApplication } from "@nestjs/common";
import { NestFactory } from "@nestjs/core";
import express from "express";
import { AppModule } from "./app.module.js";
import { type AppConfig, loadConfig } from "./config.js";

export async function createApp(config: AppConfig = loadConfig(process.env)): Promise<INestApplication> {
  const app = await NestFactory.create(AppModule.register(config), { bodyParser: false });

  app.setGlobalPrefix("api");
  app.use(express.json());

  return app;
}
