import Link from "next/link";
import type { ReactNode } from "react";

/** Small metadata pill. Pass `href` to make it a link. */
export function Chip({
  children,
  href,
  tone = "default",
}: {
  children: ReactNode;
  href?: string;
  tone?: "default" | "accent";
}) {
  const className = `inline-flex items-center rounded-full border px-2.5 py-0.5 text-xs leading-5 ${
    tone === "accent"
      ? "border-accent/40 text-accent"
      : "border-white/10 text-muted"
  } ${href ? "transition-colors hover:border-white/30 hover:text-foreground" : ""}`;
  return href ? (
    <Link href={href} className={className}>
      {children}
    </Link>
  ) : (
    <span className={className}>{children}</span>
  );
}

export function SectionHeading({
  id,
  children,
  action,
}: {
  id: string;
  children: ReactNode;
  action?: ReactNode;
}) {
  return (
    <div className="mb-4 flex items-baseline justify-between gap-4">
      <h2 id={id} className="text-lg font-semibold tracking-tight">
        {children}
      </h2>
      {action}
    </div>
  );
}

export function TextLink({ href, children }: { href: string; children: ReactNode }) {
  return (
    <Link href={href} className="text-sm text-accent underline-offset-4 hover:underline">
      {children}
    </Link>
  );
}

/** Explains an empty result. Never fabricates content to fill the space. */
export function EmptyState({
  title,
  children,
  action,
}: {
  title: string;
  children?: ReactNode;
  action?: ReactNode;
}) {
  return (
    <div className="rounded-lg border border-dashed border-white/15 px-6 py-10 text-center">
      <p className="font-medium">{title}</p>
      {children ? <div className="mx-auto mt-2 max-w-prose text-sm text-muted">{children}</div> : null}
      {action ? <div className="mt-4">{action}</div> : null}
    </div>
  );
}
