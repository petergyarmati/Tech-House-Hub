import type { ReactNode } from "react";

export function AuthShell({ title, children }: { title: string; children: ReactNode }) {
  return (
    <div className="mx-auto w-full max-w-sm px-4 py-12 sm:px-6">
      <h1 className="mb-6 text-xl font-semibold tracking-tight">{title}</h1>
      {children}
    </div>
  );
}

export function NotConfigured() {
  return (
    <div role="note" className="rounded-md border border-amber-400/40 bg-amber-400/10 p-3 text-sm">
      Editor sign-in is not configured on this server. Set <code>NEON_AUTH_BASE_URL</code> and{" "}
      <code>NEON_AUTH_COOKIE_SECRET</code> (see the README).
    </div>
  );
}
