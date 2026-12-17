import { z } from 'zod';

// These mirror the backend DTOs (backend/src/auth/dto), so most mistakes are caught before
// the request. The server still validates everything; its messages are shown if it disagrees.

// The symbol set of class-validator's IsStrongPassword, which the backend uses.
const SYMBOL = /[-#!$@£%^&*()_+|~=`{}[\]:";'<>?,./\\ ]/;

export const passwordRule = z
  .string()
  .min(8, 'At least 8 characters')
  .max(64, 'At most 64 characters')
  .regex(/[a-z]/, 'Add a lowercase letter')
  .regex(/[A-Z]/, 'Add an uppercase letter')
  .regex(/[0-9]/, 'Add a digit')
  .regex(SYMBOL, 'Add a symbol, for example # or !');

const email = z.email('Enter a valid email address').max(254);

export const loginSchema = z.object({
  email,
  password: z.string().min(1, 'Enter your password').max(64),
});

export const registerSchema = z.object({
  email,
  username: z.string().regex(/^[a-zA-Z0-9_]{3,20}$/, '3-20 letters, digits or underscores'),
  displayName: z.string().trim().min(1, 'Enter a display name').max(50, 'At most 50 characters'),
  password: passwordRule,
  // Optional: filled in only when registering as an artist.
  artistName: z
    .string()
    .trim()
    .refine((v) => v === '' || (v.length >= 2 && v.length <= 60), '2-60 characters'),
});

export const forgotPasswordSchema = z.object({ email });

export const resetPasswordSchema = z.object({ password: passwordRule });

export type LoginValues = z.infer<typeof loginSchema>;
export type RegisterValues = z.infer<typeof registerSchema>;
export type ForgotPasswordValues = z.infer<typeof forgotPasswordSchema>;
export type ResetPasswordValues = z.infer<typeof resetPasswordSchema>;
