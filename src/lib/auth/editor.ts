/**
 * Who may use the admin area.
 *
 * Identity comes from Neon Auth; this module only decides authorisation.
 * Anyone can create a Neon Auth account (the hosted sign-up endpoint is public),
 * so an email address alone is never trusted. A user is an editor when:
 *
 *  1. their Neon Auth role includes "admin" (set by the project owner), or
 *  2. their email is in EDITOR_EMAILS **and** Neon Auth reports it as verified.
 *
 * Banned users are never editors.
 */

export interface Editor {
  id: string;
  email: string;
  name: string;
}

export function parseEditorAllowlist(raw: string | undefined): ReadonlySet<string> {
  return new Set(
    (raw ?? "")
      .split(/[,\s]+/)
      .map((e) => e.trim().toLowerCase())
      .filter((e) => e.includes("@")),
  );
}

function readRoles(role: unknown): string[] {
  if (Array.isArray(role)) return role.map((r) => String(r).trim());
  if (typeof role === "string") return role.split(",").map((r) => r.trim());
  return [];
}

/** Returns the editor identity, or null when the user may not edit. */
export function toEditor(user: unknown, allowlist: ReadonlySet<string>): Editor | null {
  if (!user || typeof user !== "object") return null;
  const u = user as Record<string, unknown>;
  if (typeof u.id !== "string" || typeof u.email !== "string") return null;
  if (u.banned === true) return null;

  const email = u.email.trim().toLowerCase();
  const isAdmin = readRoles(u.role).includes("admin");
  const isVerifiedAllowlisted = u.emailVerified === true && allowlist.has(email);
  if (!isAdmin && !isVerifiedAllowlisted) return null;

  return { id: u.id, email, name: typeof u.name === "string" && u.name ? u.name : email };
}

/**
 * Only same-site relative paths are allowed as post-login destinations,
 * to prevent open redirects ("//evil.example", "https://…", "/\\evil").
 */
export function safeNextPath(value: unknown, fallback = "/admin"): string {
  if (typeof value !== "string") return fallback;
  if (!value.startsWith("/") || value.startsWith("//") || value.startsWith("/\\")) return fallback;
  if (/[\r\n]/.test(value)) return fallback;
  return value;
}
