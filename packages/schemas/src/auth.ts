import { z } from "zod";

import { textSchema } from "./common.js";

export const PASSWORD_MIN_LENGTH = 8;
export const PASSWORD_MAX_LENGTH = 128;
export const PROFILE_PHOTO_MAX_CHARS = 80_000;
export const MAX_PHOTO_BYTES = 5 * 1024 * 1024;
export const PHOTO_TYPES = ["image/jpeg", "image/png", "image/webp"] as const;
export const LOCALE_HEADER = "x-naji-locale";

const PERSON_NAME_MAX = 50;

export const emailSchema = z
  .string()
  .trim()
  .toLowerCase()
  .pipe(z.email({ pattern: z.regexes.email }));

const passwordSchema = z.string().min(PASSWORD_MIN_LENGTH).max(PASSWORD_MAX_LENGTH);
const personNameSchema = z.string().trim().min(1).max(PERSON_NAME_MAX);

export const signUpSchema = z.object({
  email: emailSchema,
  password: passwordSchema,
  firstName: personNameSchema,
  lastName: personNameSchema,
});

export const signInSchema = z.object({
  email: emailSchema,
  password: passwordSchema,
});

export const forgotPasswordSchema = z.object({
  email: emailSchema,
});

export const resetPasswordSchema = z
  .object({
    newPassword: passwordSchema,
    confirmPassword: z.string(),
  })
  .refine((values) => values.newPassword === values.confirmPassword, {
    path: ["confirmPassword"],
    message: "passwordsMismatch",
    params: { i18n: "passwordsMismatch" },
  });

export const changePasswordSchema = z.object({
  currentPassword: passwordSchema,
  newPassword: passwordSchema,
});

export const updateProfileNameSchema = z.object({
  firstName: personNameSchema,
  lastName: z.string().trim().max(PERSON_NAME_MAX),
});

export const userProfileSchema = z.object({
  name: textSchema
    .trim()
    .min(1)
    .max(PERSON_NAME_MAX * 2 + 1),
  image: z
    .union([z.literal(""), z.string().startsWith("data:image/jpeg;base64,").max(PROFILE_PHOTO_MAX_CHARS)])
    .nullish(),
});

export const sessionUserSchema = z.object({
  id: z.string(),
  email: emailSchema,
  name: z.string(),
});

export const deleteUserSchema = z.object({
  token: z.string(),
});

export function displayName(firstName: string, lastName: string): string {
  return `${firstName} ${lastName}`.trim();
}

export type SignUpInput = z.infer<typeof signUpSchema>;
export type SessionUser = z.infer<typeof sessionUserSchema>;
export type DeleteUserInput = z.infer<typeof deleteUserSchema>;
