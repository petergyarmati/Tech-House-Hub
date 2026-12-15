"use server";

import { redirect } from "next/navigation";
import { z } from "zod";
import { parseEditorAllowlist, safeNextPath } from "@/lib/auth/editor";
import { errorState, zodFieldErrors, type FormState } from "@/lib/form-state";
import { text } from "@/server/admin/action-utils";
import { getNeonAuth } from "@/server/auth/neon-auth";

const NOT_CONFIGURED = "Sign-in is not configured on this server yet.";

const signInSchema = z.object({
  email: z.email({ error: "Enter a valid email address" }).max(254),
  password: z.string().min(1, { error: "Enter your password" }).max(256),
});

export async function signInAction(_prev: FormState, formData: FormData): Promise<FormState> {
  const auth = getNeonAuth();
  if (!auth) return errorState(NOT_CONFIGURED);

  const parsed = signInSchema.safeParse({
    email: text(formData, "email").trim(),
    password: text(formData, "password"),
  });
  if (!parsed.success) return errorState("Please fix the highlighted fields.", zodFieldErrors(parsed.error));

  const { error } = await auth.signIn.email(parsed.data);
  if (error) {
    // Same message for unknown email and wrong password, so accounts cannot be probed.
    return errorState("Email or password is incorrect, or the email address is not verified yet.");
  }
  redirect(safeNextPath(text(formData, "next")));
}

const signUpSchema = z.object({
  name: z.string().trim().min(1, { error: "Enter your name" }).max(100),
  email: z.email({ error: "Enter a valid email address" }).max(254),
  password: z
    .string()
    .min(12, { error: "Use at least 12 characters" })
    .max(256),
});

/**
 * Editor sign-up. Limited to EDITOR_EMAILS for a clearer experience; this is not the
 * security boundary (see src/lib/auth/editor.ts): editor rights also need a verified
 * email or the Neon Auth admin role.
 */
export async function signUpAction(_prev: FormState, formData: FormData): Promise<FormState> {
  const auth = getNeonAuth();
  if (!auth) return errorState(NOT_CONFIGURED);

  const parsed = signUpSchema.safeParse({
    name: text(formData, "name"),
    email: text(formData, "email").trim().toLowerCase(),
    password: text(formData, "password"),
  });
  if (!parsed.success) return errorState("Please fix the highlighted fields.", zodFieldErrors(parsed.error));

  if (!parseEditorAllowlist(process.env.EDITOR_EMAILS).has(parsed.data.email)) {
    return errorState("Accounts are only available to the library’s editors.", {
      email: "This email address is not on the editor list.",
    });
  }

  const { data, error } = await auth.signUp.email(parsed.data);
  if (error) return errorState("The account could not be created. It may already exist; try signing in.");

  const hasSession = Boolean((data as { token?: unknown } | null)?.token);
  if (hasSession) redirect("/admin");
  return {
    status: "success",
    message: "Account created. Check your inbox to verify your email address, then sign in.",
  };
}

export async function signOutAction(): Promise<void> {
  const auth = getNeonAuth();
  if (auth) await auth.signOut();
  redirect("/");
}
