import { createNeonAuth } from "@neon/auth/next/server";

export type NeonAuth = ReturnType<typeof createNeonAuth>;

let instance: NeonAuth | null | undefined;

/**
 * The Neon Auth instance, created on first use so builds and pages that never
 * touch auth work without auth environment variables. Returns null when auth is
 * not configured; callers must then deny access (fail closed).
 *
 * Imported by proxy.ts as well, so this module must not import "server-only".
 */
export function getNeonAuth(): NeonAuth | null {
  if (instance === undefined) {
    const baseUrl = process.env.NEON_AUTH_BASE_URL;
    const secret = process.env.NEON_AUTH_COOKIE_SECRET;
    instance =
      baseUrl && secret && secret.length >= 32
        ? createNeonAuth({ baseUrl, cookies: { secret } })
        : null;
  }
  return instance;
}
