import type { PrismaClient } from "@naji/database";
import { PASSWORD_MAX_LENGTH, PASSWORD_MIN_LENGTH, userProfileSchema } from "@naji/schemas";
import argon2 from "argon2";
import { betterAuth } from "better-auth";
import { prismaAdapter } from "better-auth/adapters/prisma";
import { APIError, createAuthMiddleware } from "better-auth/api";
import { jwt } from "better-auth/plugins";
import type { z } from "zod";

import type { AppConfig } from "../../shared/config/config.js";
import type { MailSender } from "../../shared/mail/mail.js";
import type { ConnectionsService } from "./connections/connections.service.js";
import { createAuthMail } from "./mail/auth-mail.js";
import { keepLocaleForCallback } from "./mail/email-locale.js";
import { mcpPlugin, withRefreshScope } from "./oauth/oauth.js";

export const AUTH = Symbol("AUTH");

export type Auth = ReturnType<typeof createAuth>;

const AUTH_ERROR_PATH = "/login";
const SESSION_EXPIRES_IN_SECONDS = 60 * 60 * 24 * 7;
const SESSION_UPDATE_AGE_SECONDS = 60 * 60 * 24;
const EMAIL_VERIFICATION_EXPIRES_IN_SECONDS = 60 * 60 * 24;
const RESET_PASSWORD_EXPIRES_IN_SECONDS = 60 * 60;

export function createAuth(
  prisma: PrismaClient,
  config: AppConfig,
  mail: MailSender,
  connections: Pick<ConnectionsService, "disconnectAll">,
) {
  const authMail = createAuthMail(mail, config.authUrl);

  return betterAuth({
    basePath: "/api/auth",
    baseURL: config.authUrl,
    secret: config.authSecret,
    trustedOrigins: config.trustedOrigins,
    database: prismaAdapter(prisma, { provider: "postgresql" }),
    account: { modelName: "authAccount" },
    onAPIError: { errorURL: AUTH_ERROR_PATH },
    socialProviders: {
      google: { ...config.social.google, requireEmailVerification: true },
      discord: { ...config.social.discord, requireEmailVerification: true },
    },
    emailAndPassword: {
      enabled: true,
      requireEmailVerification: true,
      minPasswordLength: PASSWORD_MIN_LENGTH,
      maxPasswordLength: PASSWORD_MAX_LENGTH,
      resetPasswordTokenExpiresIn: RESET_PASSWORD_EXPIRES_IN_SECONDS,
      revokeSessionsOnPasswordReset: true,
      sendResetPassword: authMail.sendResetPassword,
      onPasswordReset: ({ user }) => connections.disconnectAll(user.id),
      onExistingUserSignUp: authMail.onExistingUserSignUp,
      password: {
        hash: (password) => argon2.hash(password, { type: argon2.argon2id }),
        verify: ({ hash, password }) => argon2.verify(hash, password),
      },
    },
    emailVerification: {
      sendOnSignUp: true,
      sendOnSignIn: true,
      autoSignInAfterVerification: true,
      expiresIn: EMAIL_VERIFICATION_EXPIRES_IN_SECONDS,
      sendVerificationEmail: authMail.sendVerificationEmail,
    },
    session: {
      expiresIn: SESSION_EXPIRES_IN_SECONDS,
      updateAge: SESSION_UPDATE_AGE_SECONDS,
    },
    plugins: [jwt(), mcpPlugin(config)],
    advanced: {
      useSecureCookies: config.nodeEnv === "production",
    },
    rateLimit: {
      enabled: config.rateLimit.authEnabled,
      window: config.rateLimit.authWindowSec,
      max: config.rateLimit.authMax,
      storage: "memory",
      customRules: {
        "/sign-in/email": {
          window: config.rateLimit.authSensitiveWindowSec,
          max: config.rateLimit.authSensitiveMax,
        },
        "/sign-up/email": {
          window: config.rateLimit.authSensitiveWindowSec,
          max: config.rateLimit.authSensitiveMax,
        },
        "/change-password": {
          window: config.rateLimit.authSensitiveWindowSec,
          max: config.rateLimit.authSensitiveMax,
        },
        "/send-verification-email": {
          window: config.rateLimit.authSensitiveWindowSec,
          max: config.rateLimit.authSensitiveMax,
        },
        "/request-password-reset": {
          window: config.rateLimit.authSensitiveWindowSec,
          max: config.rateLimit.authSensitiveMax,
        },
      },
    },
    hooks: {
      before: createAuthMiddleware(async (ctx) => {
        if (ctx.path === "/sign-up/email") {
          assertProfile(userProfileSchema, ctx.body);
        }

        if (ctx.path === "/sign-in/social") {
          await keepLocaleForCallback(ctx.request);
        }

        if (ctx.path === "/update-user") {
          assertProfile(userProfileSchema.partial(), ctx.body);
        }

        if (ctx.path === "/oauth2/authorize") {
          return { context: { ...ctx, query: withRefreshScope(ctx.query) } };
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
    throw new APIError("BAD_REQUEST", { code: "INVALID_PROFILE", message: "Invalid name or photo" });
  }
}
