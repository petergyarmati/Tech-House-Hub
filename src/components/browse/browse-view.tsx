import Link from "next/link";
import { pluralize } from "@/lib/format";
import {
  browseHref,
  clearedFilters,
  hasActiveFilters,
  withFilters,
  type BrowseFilters,
} from "@/lib/search/filters";
import {
  DIFFICULTIES,
  DIFFICULTY_LABELS,
  DURATION_BUCKETS,
  LANGUAGE_LABELS,
  LANGUAGES,
  RESOURCE_TYPE_LABELS,
  RESOURCE_TYPES,
  VIDEO_TYPE_LABELS,
  VIDEO_TYPES,
} from "@/lib/taxonomy/controlled-values";
import {
  getFilterOptions,
  getTagBySlug,
  listCategories,
  searchVideos,
  type CategorySummary,
  type FilterOptions,
} from "@/server/catalog";
import { EmptyState } from "../ui";
import { VideoGrid } from "../video-card";
import { ActiveFilters } from "./active-filters";
import { FilterPanel, type FilterGroup } from "./filter-panel";
import { Pagination } from "./pagination";
import { SortSelect } from "./sort-select";

const FORM_ID = "browse-filters";

function buildFilterGroups(options: FilterOptions): FilterGroup[] {
  return [
    {
      key: "difficulty",
      legend: "Difficulty",
      options: DIFFICULTIES.map((v) => ({ value: v, label: DIFFICULTY_LABELS[v] })),
    },
    {
      key: "videoType",
      legend: "Video type",
      options: VIDEO_TYPES.map((v) => ({ value: v, label: VIDEO_TYPE_LABELS[v] })),
    },
    { key: "daw", legend: "DAW", options: options.daws.map((d) => ({ value: d.slug, label: d.name })) },
    {
      key: "plugin",
      legend: "Plugin / instrument",
      options: options.plugins.map((p) => ({ value: p.slug, label: p.name })),
    },
    {
      key: "language",
      legend: "Language",
      options: LANGUAGES.map((v) => ({ value: v, label: LANGUAGE_LABELS[v] })),
    },
    {
      key: "duration",
      legend: "Duration",
      options: DURATION_BUCKETS.map((b) => ({ value: b.key, label: b.label })),
    },
    {
      key: "resource",
      legend: "Resources",
      options: RESOURCE_TYPES.map((v) => ({ value: v, label: RESOURCE_TYPE_LABELS[v] })),
    },
  ];
}

function CategoryNav({
  filters,
  categories,
}: {
  filters: BrowseFilters;
  categories: CategorySummary[];
}) {
  const items = [
    { slug: null, name: "All categories" },
    ...categories.map((c) => ({ slug: c.slug, name: c.name })),
  ];
  return (
    <nav aria-label="Categories" className="-mx-4 overflow-x-auto px-4 sm:mx-0 sm:px-0">
      <ul className="flex gap-2 pb-1 sm:flex-wrap">
        {items.map((item) => {
          const active = filters.category === item.slug;
          return (
            <li key={item.slug ?? "all"} className="shrink-0">
              <Link
                href={browseHref(withFilters(filters, { category: item.slug }))}
                aria-current={active ? "page" : undefined}
                className={`inline-block rounded-full border px-3 py-1 text-sm whitespace-nowrap transition-colors ${
                  active
                    ? "border-accent bg-accent text-black"
                    : "border-white/15 text-muted hover:border-white/30 hover:text-foreground"
                }`}
              >
                {item.name}
              </Link>
            </li>
          );
        })}
      </ul>
    </nav>
  );
}

/** Category navigation, filters, sorting and results. Shared by /browse and /categories/[slug]. */
export async function BrowseView({
  filters,
  category,
}: {
  filters: BrowseFilters;
  category: CategorySummary | null;
}) {
  const [result, options, categories, tag] = await Promise.all([
    searchVideos(filters),
    getFilterOptions(),
    listCategories(),
    filters.tag ? getTagBySlug(filters.tag) : Promise.resolve(null),
  ]);
  const groups = buildFilterGroups(options);
  const filtered = hasActiveFilters(filters);
  const formKey = browseHref({ ...filters, page: 1 });

  return (
    <div className="space-y-6">
      <CategoryNav filters={filters} categories={categories} />

      <div className="grid gap-8 lg:grid-cols-[15rem_1fr]">
        <aside aria-label="Filters">
          <FilterPanel
            key={formKey}
            formId={FORM_ID}
            action={category ? `/categories/${category.slug}` : "/browse"}
            filters={filters}
            groups={groups}
            searchLabel={category ? `Search in ${category.name}` : "Search"}
          />
        </aside>

        <section aria-labelledby="results-heading" className="min-w-0 space-y-4">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <h2 id="results-heading" className="text-sm text-muted" aria-live="polite">
              {pluralize(result.total, "tutorial")}
              {filtered
                ? result.total === 1
                  ? " matches your filters"
                  : " match your filters"
                : category
                  ? " in this category"
                  : " in the library"}
            </h2>
            <SortSelect
              key={`sort-${formKey}-${filters.sort}`}
              formId={FORM_ID}
              value={filters.sort}
              hasQuery={Boolean(filters.q)}
            />
          </div>

          <ActiveFilters filters={filters} groups={groups} tagName={tag?.name ?? null} />

          {result.items.length > 0 ? (
            <VideoGrid videos={result.items} label="Tutorials" />
          ) : result.total > 0 ? (
            <EmptyState
              title="There are no more results on this page."
              action={
                <Link href={browseHref({ ...filters, page: 1 })} className="text-sm text-accent underline">
                  Go to the first page
                </Link>
              }
            />
          ) : (
            <EmptyState
              title="No matching tutorials are currently in the library."
              action={
                filtered ? (
                  <Link href={browseHref(clearedFilters(filters))} className="text-sm text-accent underline">
                    Clear search and filters
                  </Link>
                ) : null
              }
            >
              {filtered ? (
                <p>Try removing a filter, or search for a related term such as a sound, plugin or technique.</p>
              ) : category ? (
                <p>Tutorials for this category are still being curated.</p>
              ) : (
                <p>The library is still being curated. Check back soon.</p>
              )}
            </EmptyState>
          )}

          <Pagination filters={filters} pageCount={result.pageCount} />
        </section>
      </div>
    </div>
  );
}

export function BrowseViewSkeleton() {
  return (
    <div role="status" className="space-y-6">
      <span className="sr-only">Loading tutorials…</span>
      <div aria-hidden="true" className="flex gap-2">
        {Array.from({ length: 6 }, (_, i) => (
          <div key={i} className="h-8 w-28 animate-pulse rounded-full bg-white/5" />
        ))}
      </div>
      <div aria-hidden="true" className="grid gap-8 lg:grid-cols-[15rem_1fr]">
        <div className="hidden h-96 animate-pulse rounded-lg bg-white/5 lg:block" />
        <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4">
          {Array.from({ length: 8 }, (_, i) => (
            <div key={i} className="aspect-[4/5] animate-pulse rounded-lg bg-white/5" />
          ))}
        </div>
      </div>
    </div>
  );
}
