import type { Metadata } from "next";
import Link from "next/link";
import { Suspense } from "react";
import { AdminNav, AdminNavLinks } from "@/components/admin/admin-nav";
import { SubmitButton } from "@/components/forms";
import { getEditorSession } from "@/server/auth/session";
import { signOutAction } from "../auth/actions";

export const metadata: Metadata = {
  title: { default: "Admin", template: "%s · Admin · Tech House Learning Hub" },
  robots: { index: false, follow: false },
};

/**
 * Admin chrome only. Authorisation happens in every page and server action
 * (requireEditor), not here: layouts do not re-run on client navigation.
 */
export default function AdminLayout({ children }: LayoutProps<"/admin">) {
  return (
    <div className="mx-auto w-full max-w-7xl space-y-6 px-4 py-6 sm:px-6">
      <div className="flex flex-wrap items-center justify-between gap-3 border-b border-white/8 pb-4">
        <div className="flex flex-wrap items-center gap-4">
          <p className="font-mono text-xs tracking-wider text-accent uppercase">Editor</p>
          <Suspense fallback={<AdminNavLinks pathname={null} />}>
            <AdminNav />
          </Suspense>
        </div>
        <Suspense fallback={null}>
          <EditorBadge />
        </Suspense>
      </div>
      {children}
    </div>
  );
}

async function EditorBadge() {
  const session = await getEditorSession();
  if (session.status !== "editor") return null;
  return (
    <div className="flex items-center gap-3 text-sm">
      <span className="text-muted">{session.editor.email}</span>
      <Link href="/" className="text-muted hover:text-foreground">
        View site
      </Link>
      <form action={signOutAction}>
        <SubmitButton variant="secondary" pendingLabel="Signing out…">
          Sign out
        </SubmitButton>
      </form>
    </div>
  );
}
