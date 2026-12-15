"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";

const LINKS = [
  { href: "/", label: "Discover", match: (p: string) => p === "/" },
  {
    href: "/browse",
    label: "Browse",
    match: (p: string) => p.startsWith("/browse") || p.startsWith("/categories"),
  },
];

/** Highlights the current section. Render inside <Suspense> (the pathname is request data). */
export function SiteNav() {
  return <SiteNavLinks pathname={usePathname()} />;
}

/** Static fallback renders with `pathname={null}`: same links, no highlight. */
export function SiteNavLinks({ pathname }: { pathname: string | null }) {
  return (
    <nav aria-label="Main">
      <ul className="flex items-center gap-1">
        {LINKS.map((link) => {
          const active = pathname !== null && link.match(pathname);
          return (
            <li key={link.href}>
              <Link
                href={link.href}
                aria-current={active ? "page" : undefined}
                className={`rounded-md px-3 py-1.5 text-sm transition-colors ${
                  active
                    ? "bg-white/10 text-foreground"
                    : "text-muted hover:bg-white/5 hover:text-foreground"
                }`}
              >
                {link.label}
              </Link>
            </li>
          );
        })}
      </ul>
    </nav>
  );
}
