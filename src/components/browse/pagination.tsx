import Link from "next/link";
import { browseHref, type BrowseFilters } from "@/lib/search/filters";

export function Pagination({ filters, pageCount }: { filters: BrowseFilters; pageCount: number }) {
  if (pageCount <= 1) return null;
  const { page } = filters;
  const linkClass =
    "rounded-md border border-white/15 px-3 py-1.5 text-sm transition-colors hover:border-white/30";

  return (
    <nav aria-label="Pagination" className="flex items-center justify-center gap-3 pt-4">
      {page > 1 ? (
        <Link href={browseHref({ ...filters, page: page - 1 })} className={linkClass} rel="prev">
          Previous
        </Link>
      ) : null}
      <span className="text-sm text-muted" aria-current="page">
        Page {Math.min(page, pageCount)} of {pageCount}
      </span>
      {page < pageCount ? (
        <Link href={browseHref({ ...filters, page: page + 1 })} className={linkClass} rel="next">
          Next
        </Link>
      ) : null}
    </nav>
  );
}
