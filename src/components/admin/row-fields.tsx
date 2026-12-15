import type { ReactNode } from "react";

/** Compact labelled input for admin row forms (server-rendered). */
export function RowField({
  label,
  children,
  className = "",
}: {
  label: string;
  children: ReactNode;
  className?: string;
}) {
  return (
    <label className={`flex flex-col gap-1 text-xs text-muted ${className}`}>
      {label}
      {children}
    </label>
  );
}

export const rowInput =
  "rounded-md border border-white/15 bg-background px-2 py-1.5 text-sm text-foreground placeholder:text-muted/60";
