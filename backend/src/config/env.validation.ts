const REQUIRED = [
  'DATABASE_URL',
  'JWT_ACCESS_SECRET',
  'JWT_STREAM_SECRET',
  'APP_URL',
  'UPLOAD_DIR',
  'SMTP_HOST',
  'SMTP_PORT',
  'MAIL_FROM',
];
const SECRETS = ['JWT_ACCESS_SECRET', 'JWT_STREAM_SECRET'];
const MIN_SECRET_LENGTH = 32;

// Fails fast at start-up so a missing variable never shows up later as a confusing runtime error.
export function validateEnv(
  config: Record<string, unknown>,
): Record<string, unknown> {
  const missing = REQUIRED.filter(
    (key) => config[key] === undefined || config[key] === '',
  );
  if (missing.length)
    throw new Error(`Missing environment variables: ${missing.join(', ')}`);

  for (const key of SECRETS) {
    if (String(config[key]).length < MIN_SECRET_LENGTH) {
      throw new Error(
        `${key} must be at least ${MIN_SECRET_LENGTH} characters`,
      );
    }
  }
  return config;
}
