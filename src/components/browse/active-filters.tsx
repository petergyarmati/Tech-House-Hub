import Link from "next/link";
import {
  browseHref,
  clearedFilters,
  hasActiveFilters,
  withFilters,
  withoutValue,
  type BrowseFilters,
} from "@/lib/search/filters";
import type { FilterGroup } from "./filter-panel";

interface ActiveFilter {
  key: string;
  label: string;
  href: string;
}

export function listActiveFilters(
  filters: BrowseFilters,
  groups: FilterGroup[],
  tagName: string | null,
): ActiveFilter[] {
  const active: ActiveFilter[] = [];
  if (filters.q) {
    active.push({ key: "q", label: `“${filters.q}”`, href: browseHref(withFilters(filters, { q: "" })) });
  }
  if (filters.tag) {
    active.push({
      key: "tag",
      label: `Tag: ${tagName ?? filters.tag}`,
      href: browseHref(withFilters(filters, { tag: null })),
    });
  }
  for (const group of groups) {
    for (const value of filters[group.key] as string[]) {
      const option = group.options.find((o) => o.value === value);
      active.push({
        key: `${group.key}-${value}`,
        label: `${group.legend}: ${option?.label ?? value}`,
        href: browseHref(withoutValue(filters, group.key, value)),
      });
    }
  }
  return active;
}

export function ActiveFilters({
  filters,
  groups,
  tagName,
}: {
  filters: BrowseFilters;
  groups: FilterGroup[];
  tagName: string | null;
}) {
  if (!hasActiveFilters(filters)) return null;
  const active = listActiveFilters(filters, groups, tagName);

  return (
    <div className="flex flex-wrap items-center gap-2">
      <h2 className="sr-only">Active filters</h2>
      <ul className="flex flex-wrap gap-2">
        {active.map((filter) => (
          <li key={filter.key}>
            <Link
              href={filter.href}
              className="inline-flex items-center gap-1.5 rounded-full border border-accent/40 py-0.5 pr-2 pl-3 text-xs text-foreground hover:border-accent"
            >
              {filter.label}
              <span aria-hidden="true" className="text-muted">
                ×
              </span>
              <span className="sr-only">(remove filter)</span>
            </Link>
          </li>
        ))}
      </ul>
      <Link
        href={browseHref(clearedFilters(filters))}
        className="text-xs text-muted underline underline-offset-4 hover:text-foreground"
      >
        Clear all
      </Link>
    </div>
  );
}
