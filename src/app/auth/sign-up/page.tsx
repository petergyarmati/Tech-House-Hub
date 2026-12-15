import type { Metadata } from "next";
import { connection } from "next/server";
import { Suspense } from "react";
import { AuthShell, NotConfigured } from "@/components/auth/auth-shell";
import { SignUpForm } from "@/components/auth/auth-forms";
import { getNeonAuth } from "@/server/auth/neon-auth";

export const metadata: Metadata = { title: "Create editor account", robots: { index: false } };

export default function SignUpPage() {
  return (
    <AuthShell title="Create editor account">
      <Suspense fallback={null}>
        <SignUpContent />
      </Suspense>
    </AuthShell>
  );
}

async function SignUpContent() {
  await connection(); // auth configuration is read from the runtime environment
  return getNeonAuth() ? <SignUpForm /> : <NotConfigured />;
}
