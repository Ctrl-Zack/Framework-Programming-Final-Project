import { hash, verify } from '@node-rs/argon2';
import { createHash, randomBytes } from 'crypto';

// argon2id with the OWASP minimum recommended parameters.
export const hashPassword = (password: string): Promise<string> =>
  hash(password, { memoryCost: 19456, timeCost: 2, parallelism: 1 });

export const verifyPassword = (
  passwordHash: string,
  password: string,
): Promise<boolean> => verify(passwordHash, password);

/** A random, URL-safe token. Only its hash goes into the database. */
export const newRawToken = (): string => randomBytes(32).toString('base64url');

export const sha256 = (raw: string): string =>
  createHash('sha256').update(raw).digest('hex');
