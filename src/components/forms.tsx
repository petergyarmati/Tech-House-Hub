"use client";

import {
  createContext,
  startTransition,
  use,
  useActionState,
  useEffect,
  useId,
  useRef,
  type FormEvent,
  type ReactNode,
} from "react";
import { useFormStatus } from "react-dom";
import { IDLE, type FormState } from "@/lib/form-state";

type Action = (prev: FormState, formData: FormData) => Promise<FormState>;

/**
 * Submits a server-action form without React's automatic reset, so a validation
 * error never wipes what the editor typed. Without JavaScript the plain `action`
 * attribute still works.
 */
export function useActionForm(
  action: Action,
  options: { confirmDelete?: string; resetOnSuccess?: boolean } = {},
) {
  const [state, formAction, isPending] = useActionState(action, IDLE);
  const formRef = useRef<HTMLFormElement | null>(null);
  const { confirmDelete, resetOnSuccess } = options;

  useEffect(() => {
    if (resetOnSuccess && state.status === "success") formRef.current?.reset();
  }, [state, resetOnSuccess]);

  function onSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    formRef.current = event.currentTarget;
    const submitter = ((event.nativeEvent as SubmitEvent).submitter ?? undefined) as
      | HTMLButtonElement
      | undefined;
    if (confirmDelete && submitter?.value === "delete" && !window.confirm(confirmDelete)) return;
    const formData = new FormData(event.currentTarget, submitter);
    startTransition(() => formAction(formData));
  }
  return { state, formAction, onSubmit, isPending };
}

/** Pending state for forms submitted through `useActionForm` (useFormStatus does not see them). */
export const PendingContext = createContext(false);

export const inputClass =
  "w-full rounded-md border border-white/15 bg-surface px-3 py-2 text-sm placeholder:text-muted/60 aria-[invalid=true]:border-red-400";

export function SubmitButton({
  children,
  pendingLabel = "Saving…",
  variant = "primary",
  name,
  value,
}: {
  children: ReactNode;
  pendingLabel?: string;
  variant?: "primary" | "secondary" | "danger";
  name?: string;
  value?: string;
}) {
  const { pending: formPending } = useFormStatus();
  const pending = formPending || use(PendingContext);
  const styles = {
    primary: "bg-accent text-black hover:brightness-110",
    secondary: "border border-white/15 hover:border-white/30",
    danger: "border border-red-400/40 text-red-300 hover:border-red-400",
  }[variant];
  return (
    <button
      type="submit"
      name={name}
      value={value}
      disabled={pending}
      aria-disabled={pending}
      className={`rounded-md px-3 py-1.5 text-sm font-medium disabled:opacity-60 ${styles}`}
    >
      {pending ? pendingLabel : children}
    </button>
  );
}

export function FormMessage({ state }: { state: FormState }) {
  if (state.status === "idle") return null;
  const isError = state.status === "error";
  return (
    <div
      role={isError ? "alert" : "status"}
      className={`rounded-md border px-3 py-2 text-sm ${
        isError ? "border-red-400/40 bg-red-400/10 text-red-200" : "border-accent/40 bg-accent/10"
      }`}
    >
      <p>{state.message}</p>
      {isError && Object.keys(state.fieldErrors).length > 0 ? (
        <ul className="mt-1 list-inside list-disc text-xs">
          {Object.entries(state.fieldErrors).map(([field, message]) => (
            <li key={field}>{message}</li>
          ))}
        </ul>
      ) : null}
    </div>
  );
}

/**
 * A server-action form for simple admin rows. Inputs are passed as children so
 * pages can render them on the server; errors are listed under the form.
 */
export function ActionForm({
  action,
  children,
  className,
  confirmDelete,
  resetOnSuccess,
}: {
  action: Action;
  children: ReactNode;
  className?: string;
  /** Asks for confirmation when the submitter has value="delete". */
  confirmDelete?: string;
  /** Clears the inputs after a successful submit (for "add" forms). */
  resetOnSuccess?: boolean;
}) {
  const { state, formAction, onSubmit, isPending } = useActionForm(action, { confirmDelete, resetOnSuccess });
  return (
    <form action={formAction} onSubmit={onSubmit} className={className}>
      <PendingContext value={isPending}>{children}</PendingContext>
      <div className="basis-full" aria-live="polite">
        <FormMessage state={state} />
      </div>
    </form>
  );
}

/** Label + input + error/help text with the right ARIA wiring. */
export function Field({
  label,
  error,
  hint,
  children,
}: {
  label: string;
  error?: string;
  hint?: string;
  children: (props: { id: string; "aria-invalid": boolean; "aria-describedby"?: string }) => ReactNode;
}) {
  const id = useId();
  const describedBy = [error ? `${id}-error` : null, hint ? `${id}-hint` : null]
    .filter(Boolean)
    .join(" ");
  return (
    <div className="space-y-1">
      <label htmlFor={id} className="block text-sm font-medium">
        {label}
      </label>
      {children({ id, "aria-invalid": Boolean(error), "aria-describedby": describedBy || undefined })}
      {hint ? (
        <p id={`${id}-hint`} className="text-xs text-muted">
          {hint}
        </p>
      ) : null}
      {error ? (
        <p id={`${id}-error`} className="text-xs text-red-300">
          {error}
        </p>
      ) : null}
    </div>
  );
}
