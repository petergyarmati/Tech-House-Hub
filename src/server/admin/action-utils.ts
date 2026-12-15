import "server-only";
import { unstable_rethrow } from "next/navigation";
import { errorState, type FormState } from "@/lib/form-state";
import { AdminInputError, NotFoundError } from "./errors";

/** Converts expected errors into form state; lets Next.js control-flow errors (redirect etc.) through. */
export function toErrorState(error: unknown): FormState {
  unstable_rethrow(error);
  if (error instanceof AdminInputError) return errorState(error.message, error.fieldErrors);
  if (error instanceof NotFoundError) return errorState(`${error.message}. It may have been deleted.`);
  console.error(error);
  return errorState("Something went wrong while saving. Please try again.");
}

/** Reads a FormData checkbox. */
export function checkbox(formData: FormData, name: string): boolean {
  const value = formData.get(name);
  return value === "on" || value === "true";
}

export function text(formData: FormData, name: string): string {
  const value = formData.get(name);
  return typeof value === "string" ? value : "";
}
