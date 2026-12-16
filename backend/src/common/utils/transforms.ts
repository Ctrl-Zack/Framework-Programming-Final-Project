import { Transform } from 'class-transformer';
import { cleanText } from './sanitize';

/** Trims and lowercases a string field (emails, usernames). */
export const Lowercase = () =>
  Transform(({ value }: { value: unknown }) =>
    typeof value === 'string' ? value.trim().toLowerCase() : value,
  );

/** Strips HTML from a free-text field (plan section 2.9). */
export const CleanText = () =>
  Transform(({ value }: { value: unknown }) =>
    typeof value === 'string' ? cleanText(value) : value,
  );
