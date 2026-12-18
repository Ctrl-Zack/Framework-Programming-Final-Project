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

// Mixtapes (US-05): title 1-100, description up to 500, hex colour.
export const mixtapeSchema = z.object({
  title: z.string().trim().min(1, 'Enter a title').max(100, 'At most 100 characters'),
  description: z.string().trim().max(500, 'At most 500 characters'),
  visibility: z.enum(['PRIVATE', 'UNLISTED', 'PUBLIC']),
  cassetteColor: z.string().regex(/^#[0-9a-fA-F]{6}$/, 'Pick a colour like #2E86AB'),
  allowDuplicates: z.boolean(),
});

// Profile (US-12): display name 1-50, bio up to 300.
export const profileSchema = z.object({
  displayName: z.string().trim().min(1, 'Enter a display name').max(50, 'At most 50 characters'),
  bio: z.string().trim().max(300, 'At most 300 characters'),
});

export const artistNameSchema = z.object({
  artistName: z.string().trim().min(2, 'At least 2 characters').max(60, 'At most 60 characters'),
});

export type MixtapeValues = z.infer<typeof mixtapeSchema>;
export type ProfileValues = z.infer<typeof profileSchema>;

// Studio album (ARCHITECTURE 7.2): title 1-120, description up to 2000.
export const albumSchema = z.object({
  title: z.string().trim().min(1, 'Enter a title').max(120, 'At most 120 characters'),
  type: z.enum(['SINGLE', 'EP', 'ALBUM']),
  genreId: z.number({ error: 'Pick a genre' }).int().min(1, 'Pick a genre'),
  releaseDate: z.string().regex(/^\d{4}-\d{2}-\d{2}$/, 'Pick a date'),
  description: z.string().trim().max(2000, 'At most 2000 characters'),
  cassetteColor: z.string().regex(/^#[0-9a-fA-F]{6}$/, 'Pick a colour like #E4572E'),
  cassetteStyle: z.enum(['CLASSIC', 'CHROME', 'METAL', 'CLEAR']),
});

// Track fields: title 1-120, lyrics up to 10,000.
export const trackSchema = z.object({
  title: z.string().trim().min(1, 'Enter a title').max(120, 'At most 120 characters'),
  explicit: z.boolean(),
  lyrics: z.string().trim().max(10_000, 'At most 10,000 characters'),
});

export type AlbumValues = z.infer<typeof albumSchema>;
export type TrackValues = z.infer<typeof trackSchema>;

// Admin moderation (ReasonDto): reject and take-down reasons are 10-500 characters.
export const reasonSchema = z.object({
  reason: z
    .string()
    .trim()
    .min(10, 'At least 10 characters, so the artist knows what to fix')
    .max(500, 'At most 500 characters'),
});
// Report resolution note (ResolveReportDto): optional, up to 500.
export const resolveSchema = z.object({
  status: z.enum(['DISMISSED', 'ACTION_TAKEN']),
  note: z.string().trim().max(500, 'At most 500 characters'),
});
export type ReasonValues = z.infer<typeof reasonSchema>;
export type ResolveValues = z.infer<typeof resolveSchema>;
