import { z } from "zod";

export const registerSchema = z.object({
  email: z.string().trim().email("Enter a valid email address.").max(160),
  password: z
    .string()
    .min(8, "The password needs at least 8 characters.")
    .max(128, "The password can have at most 128 characters."),
  displayName: z
    .string()
    .trim()
    .min(2, "The display name needs at least 2 characters.")
    .max(80, "The display name can have at most 80 characters."),
});

export const loginSchema = z.object({
  email: z.string().trim().email("Enter a valid email address."),
  password: z.string().min(1, "Enter your password.").max(128),
});

export const updateProfileSchema = z.object({
  displayName: z.string().trim().min(2).max(80),
  paydayDate: z.number().int().min(1).max(31),
  dependentStatus: z.enum([
    "single_no_dependents",
    "single_with_dependents",
    "married_no_children",
    "married_with_children",
    "irregular_income",
  ]),
  emergencyMonthsTarget: z.number().int().min(1).max(24),
  privacyModeDefault: z.boolean(),
  avatarUrl: z
    .string()
    .max(350_000, "Profile photo is too large (max ~250KB).")
    .refine(
      (v) =>
        v === "" ||
        /^data:image\/(webp|jpeg|jpg|png);base64,[A-Za-z0-9+/=]+$/.test(v),
      "Only PNG, JPEG, or WebP images are supported."
    )
    .nullable()
    .optional(),
});

export const changePasswordSchema = z.object({
  currentPassword: z.string().min(1, "Enter your current password.").max(128),
  newPassword: z
    .string()
    .min(8, "The new password needs at least 8 characters.")
    .max(128, "The new password can have at most 128 characters."),
});

export const requestResetSchema = z.object({
  email: z.string().trim().email("Enter a valid email address."),
});

export const confirmResetSchema = z.object({
  token: z.string().trim().min(16, "This reset link is not valid."),
  newPassword: z
    .string()
    .min(8, "The new password needs at least 8 characters.")
    .max(128, "The new password can have at most 128 characters."),
});
