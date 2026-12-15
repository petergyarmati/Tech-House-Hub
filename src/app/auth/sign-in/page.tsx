import type { Metadata } from "next";
import { Suspense } from "react";
import { AuthShell, NotConfigured } from "@/components/auth/auth-shell";
import { SignInForm } from "@/components/auth/auth-forms";
import { safeNextPath } from "@/lib/auth/editor";
import { getNeonAuth } from "@/server/auth/neon-auth";

export const metadata: Metadata = { title: "Editor sign in", robots: { index: false } };

export default function SignInPage({ searchParams }: PageProps<"/auth/sign-in">) {
  return (
    <AuthShell title="Editor sign in">
      <Suspense fallback={null}>
        <SignInContent searchParams={searchParams} />
      </Suspense>
    </AuthShell>
  );
}

async function SignInContent({ searchParams }: Pick<PageProps<"/auth/sign-in">, "searchParams">) {
  const { next } = await searchParams;
  if (!getNeonAuth()) return <NotConfigured />;
  return <SignInForm next={safeNextPath(Array.isArray(next) ? next[0] : next)} />;
}
