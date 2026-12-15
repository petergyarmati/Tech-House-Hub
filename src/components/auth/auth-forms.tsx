"use client";

import Link from "next/link";
import { signInAction, signUpAction } from "@/app/auth/actions";
import { Field, FormMessage, inputClass, PendingContext, SubmitButton, useActionForm } from "@/components/forms";

export function SignInForm({ next }: { next: string }) {
  const { state, formAction, onSubmit, isPending } = useActionForm(signInAction);
  const errors = state.status === "error" ? state.fieldErrors : {};
  return (
    <form action={formAction} onSubmit={onSubmit} className="space-y-4">
      <input type="hidden" name="next" value={next} />
      <Field label="Email" error={errors.email}>
        {(props) => <input {...props} name="email" type="email" autoComplete="email" required className={inputClass} />}
      </Field>
      <Field label="Password" error={errors.password}>
        {(props) => (
          <input {...props} name="password" type="password" autoComplete="current-password" required className={inputClass} />
        )}
      </Field>
      <FormMessage state={state.status === "error" ? { ...state, fieldErrors: {} } : state} />
      <PendingContext value={isPending}>
        <SubmitButton pendingLabel="Signing in…">Sign in</SubmitButton>
      </PendingContext>
      <p className="text-xs text-muted">
        Editor without an account?{" "}
        <Link href="/auth/sign-up" className="text-accent underline underline-offset-4">
          Create one
        </Link>
      </p>
    </form>
  );
}

export function SignUpForm() {
  const { state, formAction, onSubmit, isPending } = useActionForm(signUpAction);
  const errors = state.status === "error" ? state.fieldErrors : {};
  if (state.status === "success") return <FormMessage state={state} />;
  return (
    <form action={formAction} onSubmit={onSubmit} className="space-y-4">
      <Field label="Name" error={errors.name}>
        {(props) => <input {...props} name="name" autoComplete="name" required className={inputClass} />}
      </Field>
      <Field label="Email" error={errors.email} hint="Only addresses on the editor list can register.">
        {(props) => <input {...props} name="email" type="email" autoComplete="email" required className={inputClass} />}
      </Field>
      <Field label="Password" error={errors.password} hint="At least 12 characters.">
        {(props) => (
          <input {...props} name="password" type="password" autoComplete="new-password" minLength={12} required className={inputClass} />
        )}
      </Field>
      <FormMessage state={state.status === "error" ? { ...state, fieldErrors: {} } : state} />
      <PendingContext value={isPending}>
        <SubmitButton pendingLabel="Creating account…">Create editor account</SubmitButton>
      </PendingContext>
    </form>
  );
}
