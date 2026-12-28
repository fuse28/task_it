/**
 * The signing key for login tokens. In production it MUST come from the environment: a missing
 * secret would otherwise fall back to a publicly known string and anyone could forge a login.
 * (Local development keeps a fallback so the app still starts without a .env file.)
 */
export function getJwtSecret(): string {
  const secret = process.env.JWT_SECRET;
  if (secret) return secret;
  if (process.env.NODE_ENV === 'production') {
    throw new Error(
      'JWT_SECRET is not set. Refusing to start with an insecure default.',
    );
  }
  return 'dev-only-insecure-secret';
}
