import { z } from "zod";

export const registerSchema = z.object({
  email: z.string().trim().email("Format email tidak valid.").max(160),
  password: z
    .string()
    .min(8, "Kata sandi minimal 8 karakter.")
    .max(128, "Kata sandi maksimal 128 karakter."),
  displayName: z
    .string()
    .trim()
    .min(2, "Nama tampilan minimal 2 karakter.")
    .max(80, "Nama tampilan maksimal 80 karakter."),
});

export const loginSchema = z.object({
  email: z.string().trim().email("Format email tidak valid."),
  password: z.string().min(1, "Kata sandi wajib diisi.").max(128),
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
  currentPassword: z.string().min(1, "Kata sandi saat ini wajib diisi.").max(128),
  newPassword: z
    .string()
    .min(8, "Kata sandi baru minimal 8 karakter.")
    .max(128, "Kata sandi baru maksimal 128 karakter."),
});

export const requestResetSchema = z.object({
  email: z.string().trim().email("Format email tidak valid."),
});

export const confirmResetSchema = z.object({
  token: z.string().trim().min(16, "Token reset tidak valid."),
  newPassword: z
    .string()
    .min(8, "Kata sandi baru minimal 8 karakter.")
    .max(128, "Kata sandi baru maksimal 128 karakter."),
});
