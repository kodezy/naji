import "reflect-metadata";

import { NestFactory } from "@nestjs/core";

import { AppModule } from "../app/app.module.js";
import { loadConfig } from "../shared/config/config.js";
import { seedDemo } from "./demo.js";

const DEFAULT_EMAIL = "demo@naji.dev";
const DEFAULT_PASSWORD = "naji-demo-123";

async function run(): Promise<void> {
  const config = loadConfig(process.env);

  if (config.nodeEnv === "production") {
    throw new Error("The demo seed does not run in production");
  }

  const app = await NestFactory.createApplicationContext(AppModule.register(config), { logger: ["error", "warn"] });
  const email = process.env.SEED_EMAIL ?? DEFAULT_EMAIL;
  const password = process.env.SEED_PASSWORD ?? DEFAULT_PASSWORD;

  try {
    const result = await seedDemo(app, { email, password });

    if (result.skipped) {
      console.log(`${email} already has data. Use another SEED_EMAIL to seed again.`);
      return;
    }

    console.log(`Seeded ${result.transactions} transactions.`);
    console.log(`Login: ${email} / ${password}`);
  } finally {
    await app.close();
  }
}

run().catch((error: unknown) => {
  console.error(error instanceof Error ? error.message : error);
  process.exit(1);
});
