import type { PrismaClient } from "@naji/database";
import { userProfileSchema } from "@naji/schemas";
import argon2 from "argon2";
import { betterAuth } from "better-auth";
import { prismaAdapter } from "better-auth/adapters/prisma";
import { APIError, createAuthMiddleware } from "better-auth/api";
import type { z } from "zod";

import type { AppConfig } from "../../app/config.js";

export const AUTH = Symbol("AUTH");

export type Auth = ReturnType<typeof createAuth>;

const SESSION_EXPIRES_IN_SECONDS = 60 * 60 * 24 * 7;
const SESSION_UPDATE_AGE_SECONDS = 60 * 60 * 24;
const DEFAULT_CATEGORIES = ["Item", "Character", "Currency"];

export function createAuth(prisma: PrismaClient, config: AppConfig) {
  return betterAuth({
    basePath: "/api/auth",
    baseURL: config.authUrl,
    secret: config.authSecret,
    trustedOrigins: config.trustedOrigins,
    database: prismaAdapter(prisma, { provider: "postgresql" }),
    account: { modelName: "authAccount" },
    emailAndPassword: {
      enabled: true,
      autoSignIn: true,
      requireEmailVerification: false,
      minPasswordLength: 8,
      maxPasswordLength: 128,
      password: {
        hash: (password) => argon2.hash(password, { type: argon2.argon2id }),
        verify: ({ hash, password }) => argon2.verify(hash, password),
      },
    },
    session: {
      expiresIn: SESSION_EXPIRES_IN_SECONDS,
      updateAge: SESSION_UPDATE_AGE_SECONDS,
    },
    advanced: {
      useSecureCookies: config.nodeEnv === "production",
    },
    databaseHooks: {
      user: {
        create: {
          after: async (user) => {
            await prisma.category.createMany({
              data: DEFAULT_CATEGORIES.map((name) => ({ userId: user.id, name })),
            });
          },
        },
      },
    },
    hooks: {
      before: createAuthMiddleware(async (ctx) => {
        if (ctx.path === "/sign-up/email") {
          assertProfile(userProfileSchema, ctx.body);
        }

        if (ctx.path === "/update-user") {
          assertProfile(userProfileSchema.partial(), ctx.body);
        }

        if (ctx.path === "/change-password") {
          return { context: { ...ctx, body: { ...ctx.body, revokeOtherSessions: true } } };
        }
      }),
    },
  });
}

function assertProfile(schema: z.ZodType, body: unknown): void {
  if (!schema.safeParse(body).success) {
    throw new APIError("BAD_REQUEST", { message: "Invalid name or photo" });
  }
}
