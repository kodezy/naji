import "reflect-metadata";
import { loadConfig } from "./app/config.js";
import { createApp } from "./app/create-app.js";

async function bootstrap(): Promise<void> {
  const config = loadConfig(process.env);
  const app = await createApp(config);

  await app.listen(config.port, config.host);
}

bootstrap().catch((error: unknown) => {
  console.error(error instanceof Error ? error.message : error);
  process.exit(1);
});
