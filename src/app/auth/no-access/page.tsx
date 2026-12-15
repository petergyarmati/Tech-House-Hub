import type { Metadata } from "next";
import { Suspense } from "react";
import { AuthShell } from "@/components/auth/auth-shell";
import { SubmitButton } from "@/components/forms";
import { getEditorSession } from "@/server/auth/session";
import { signOutAction } from "../actions";

export const metadata: Metadata = { title: "No editor access", robots: { index: false } };

export default function NoAccessPage() {
  return (
    <AuthShell title="No editor access">
      <Suspense fallback={null}>
        <NoAccessContent />
      </Suspense>
    </AuthShell>
  );
}

async function NoAccessContent() {
  const session = await getEditorSession();
  return (
    <div className="space-y-4 text-sm">
      <p className="text-muted">
        {session.status === "forbidden" ? (
          <>
            You are signed in as <strong className="text-foreground">{session.email}</strong>, but this
            account is not an editor yet.
          </>
        ) : (
          "This account is not an editor."
        )}
      </p>
      <p className="text-muted">
        Editors need a verified email address on the editor list, or the admin role in Neon Auth. If
        you just verified your email, sign out and sign in again.
      </p>
      <form action={signOutAction}>
        <SubmitButton variant="secondary" pendingLabel="Signing out…">
          Sign out
        </SubmitButton>
      </form>
    </div>
  );
}
