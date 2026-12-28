import path from "node:path";

import tailwindcss from "@tailwindcss/vite";
import { tanstackRouter } from "@tanstack/router-plugin/vite";
import react from "@vitejs/plugin-react";
import { defineConfig, loadEnv } from "vite";

const repoRoot = path.resolve(import.meta.dirname, "../..");

export default defineConfig(({ mode }) => {
  const env = loadEnv(mode, repoRoot, "");
  const siteUrl = env.DOMAIN ? `https://${env.DOMAIN}` : "";
  const apiOrigin = `http://${env.API_HOST || "localhost"}:${env.API_PORT || 3000}`;

  return {
    plugins: [
      tanstackRouter({
        target: "react",
        autoCodeSplitting: true,
        routesDirectory: "./src/routes",
        generatedRouteTree: "./src/app/routeTree.gen.ts",
      }),
      react(),
      tailwindcss(),
    ],
    define: { "import.meta.env.SITE_URL": JSON.stringify(siteUrl) },
    resolve: {
      alias: { "@": path.resolve(import.meta.dirname, "src") },
    },
    server: {
      host: env.WEB_HOST || "localhost",
      port: Number(env.WEB_PORT || 5173),
      strictPort: true,
      proxy: {
        "/api": apiOrigin,
        "/.well-known": apiOrigin,
      },
    },
    test: {
      environment: "jsdom",
      globals: true,
      setupFiles: ["./test/setup.ts"],
      include: ["src/**/tests/**/*.test.{ts,tsx}"],
    },
  };
});
