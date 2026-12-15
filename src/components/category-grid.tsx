import Link from "next/link";
import type { CategorySummary } from "@/server/catalog/types";
import { pluralize } from "@/lib/format";

export function CategoryGrid({ categories }: { categories: CategorySummary[] }) {
  return (
    <ul className="grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-5">
      {categories.map((category) => (
        <li key={category.id}>
          <Link
            href={`/categories/${category.slug}`}
            className="flex h-full flex-col gap-1.5 rounded-lg border border-white/8 bg-surface p-4 transition-colors hover:border-white/25"
          >
            <span className="font-medium">{category.name}</span>
            <span className="line-clamp-3 text-xs leading-relaxed text-muted">
              {category.description}
            </span>
            <span className="mt-auto pt-2 font-mono text-[11px] text-muted">
              {category.videoCount > 0 ? pluralize(category.videoCount, "tutorial") : "No tutorials yet"}
            </span>
          </Link>
        </li>
      ))}
    </ul>
  );
}

export function CategoryGridSkeleton() {
  return (
    <div role="status">
      <span className="sr-only">Loading categories…</span>
      <div
        aria-hidden="true"
        className="grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-5"
      >
        {Array.from({ length: 10 }, (_, i) => (
          <div key={i} className="h-32 animate-pulse rounded-lg border border-white/8 bg-surface" />
        ))}
      </div>
    </div>
  );
}
