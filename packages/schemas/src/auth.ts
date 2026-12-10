import { z } from "zod";

export const PASSWORD_MIN_LENGTH = 8;
export const PASSWORD_MAX_LENGTH = 128;
export const PROFILE_PHOTO_MAX_CHARS = 80_000;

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

export const changePasswordSchema = z.object({
  currentPassword: passwordSchema,
  newPassword: passwordSchema,
});

export const updateProfileNameSchema = z.object({
  firstName: personNameSchema,
  lastName: personNameSchema,
});

export const userProfileSchema = z.object({
  name: z
    .string()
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

export function displayName(firstName: string, lastName: string): string {
  return `${firstName} ${lastName}`;
}

export type SignUpInput = z.infer<typeof signUpSchema>;
export type SignInInput = z.infer<typeof signInSchema>;
export type ChangePasswordInput = z.infer<typeof changePasswordSchema>;
export type UpdateProfileNameInput = z.infer<typeof updateProfileNameSchema>;
export type SessionUser = z.infer<typeof sessionUserSchema>;
