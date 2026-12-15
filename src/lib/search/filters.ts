import {
  DIFFICULTIES,
  DURATION_BUCKETS,
  LANGUAGES,
  RESOURCE_TYPES,
  VIDEO_TYPES,
  type Difficulty,
  type DurationBucketKey,
  type Language,
  type ResourceType,
  type VideoType,
} from "../taxonomy/controlled-values";
import { SLUG_PATTERN } from "../slug";

/**
 * Browse / search state, parsed from and serialised to URL search params so
 * every result page is linkable and works without JavaScript.
 *
 * Semantics: values within one filter are OR-ed, different filters are AND-ed.
 * The category lives in the path (/categories/[slug]), not the query string.
 */

export const SORT_KEYS = ["relevance", "recent", "title", "duration-asc", "duration-desc"] as const;
export type SortKey = (typeof SORT_KEYS)[number];

export const SORT_LABELS: Record<SortKey, string> = {
  relevance: "Best match",
  recent: "Recently added",
  title: "Title A–Z",
  "duration-asc": "Duration: shortest first",
  "duration-desc": "Duration: longest first",
};

export const PAGE_SIZE = 24;
const MAX_QUERY_LENGTH = 100;
const MAX_VALUES_PER_FILTER = 20;
const MAX_PAGE = 1000;

export interface BrowseFilters {
  q: string;
  category: string | null;
  tag: string | null;
  difficulty: Difficulty[];
  videoType: VideoType[];
  language: Language[];
  duration: DurationBucketKey[];
  resource: ResourceType[];
  daw: string[];
  plugin: string[];
  sort: SortKey;
  page: number;
}

/** Multi-value filters, in display order. */
export const LIST_FILTER_KEYS = [
  "difficulty",
  "videoType",
  "daw",
  "plugin",
  "language",
  "duration",
  "resource",
] as const;
export type ListFilterKey = (typeof LIST_FILTER_KEYS)[number];

/** URL parameter name for each filter (kept short and readable). */
export const FILTER_PARAM: Record<ListFilterKey | "tag" | "q" | "sort" | "page", string> = {
  q: "q",
  tag: "tag",
  difficulty: "difficulty",
  videoType: "type",
  daw: "daw",
  plugin: "plugin",
  language: "lang",
  duration: "duration",
  resource: "resource",
  sort: "sort",
  page: "page",
};

export type RawSearchParams = Record<string, string | string[] | undefined>;

function readAll(params: RawSearchParams, key: string): string[] {
  const value = params[key];
  if (value === undefined) return [];
  const list = Array.isArray(value) ? value : [value];
  return list.map((v) => v.trim()).filter(Boolean);
}

function pickAllowed<T extends string>(values: string[], allowed: readonly T[]): T[] {
  const set = new Set<string>(allowed);
  return [...new Set(values)].filter((v): v is T => set.has(v)).slice(0, MAX_VALUES_PER_FILTER);
}

function pickSlugs(values: string[]): string[] {
  return [...new Set(values)]
    .filter((v) => v.length <= 80 && SLUG_PATTERN.test(v))
    .slice(0, MAX_VALUES_PER_FILTER);
}

function firstSlug(values: string[]): string | null {
  return pickSlugs(values)[0] ?? null;
}

/** Default sort: best match while searching, otherwise most recently added. */
export function defaultSort(q: string): SortKey {
  return q ? "relevance" : "recent";
}

/**
 * Parses untrusted search params. Invalid values are dropped silently, so a
 * mangled URL degrades to a broader search instead of an error page.
 */
export function parseBrowseFilters(
  params: RawSearchParams,
  options: { category?: string | null } = {},
): BrowseFilters {
  const q = (readAll(params, FILTER_PARAM.q)[0] ?? "").replace(/\s+/g, " ").slice(0, MAX_QUERY_LENGTH).trim();

  const requestedSort = readAll(params, FILTER_PARAM.sort)[0];
  let sort: SortKey = pickAllowed(requestedSort ? [requestedSort] : [], SORT_KEYS)[0] ?? defaultSort(q);
  if (sort === "relevance" && !q) sort = "recent";

  const pageRaw = Number(readAll(params, FILTER_PARAM.page)[0] ?? "1");
  const page = Number.isInteger(pageRaw) && pageRaw >= 1 && pageRaw <= MAX_PAGE ? pageRaw : 1;

  return {
    q,
    category: options.category ?? firstSlug(readAll(params, "category")),
    tag: firstSlug(readAll(params, FILTER_PARAM.tag)),
    difficulty: pickAllowed(readAll(params, FILTER_PARAM.difficulty), DIFFICULTIES),
    videoType: pickAllowed(readAll(params, FILTER_PARAM.videoType), VIDEO_TYPES),
    language: pickAllowed(readAll(params, FILTER_PARAM.language), LANGUAGES),
    duration: pickAllowed(
      readAll(params, FILTER_PARAM.duration),
      DURATION_BUCKETS.map((b) => b.key),
    ),
    resource: pickAllowed(readAll(params, FILTER_PARAM.resource), RESOURCE_TYPES),
    daw: pickSlugs(readAll(params, FILTER_PARAM.daw)),
    plugin: pickSlugs(readAll(params, FILTER_PARAM.plugin)),
    sort,
    page,
  };
}

export function emptyFilters(category: string | null = null): BrowseFilters {
  return parseBrowseFilters({}, { category });
}

/** Builds the query string; omits defaults so URLs stay short and canonical. */
export function toSearchParams(filters: BrowseFilters): URLSearchParams {
  const params = new URLSearchParams();
  if (filters.q) params.set(FILTER_PARAM.q, filters.q);
  if (filters.tag) params.set(FILTER_PARAM.tag, filters.tag);
  for (const key of LIST_FILTER_KEYS) {
    for (const value of filters[key]) params.append(FILTER_PARAM[key], value);
  }
  if (filters.sort !== defaultSort(filters.q)) params.set(FILTER_PARAM.sort, filters.sort);
  if (filters.page > 1) params.set(FILTER_PARAM.page, String(filters.page));
  return params;
}

/** Link to a results page. The category, when set, becomes part of the path. */
export function browseHref(filters: BrowseFilters): string {
  const path = filters.category ? `/categories/${filters.category}` : "/browse";
  const query = toSearchParams(filters).toString();
  return query ? `${path}?${query}` : path;
}

/** Returns a copy with changes applied; any change resets to the first page. */
export function withFilters(filters: BrowseFilters, changes: Partial<BrowseFilters>): BrowseFilters {
  const next = { ...filters, page: 1, ...changes };
  if (next.sort === "relevance" && !next.q) next.sort = "recent";
  return next;
}

export function withoutValue(
  filters: BrowseFilters,
  key: ListFilterKey,
  value: string,
): BrowseFilters {
  return withFilters(filters, {
    [key]: (filters[key] as string[]).filter((v) => v !== value),
  } as Partial<BrowseFilters>);
}

/** True when any narrowing filter (other than the category in the path) is active. */
export function hasActiveFilters(filters: BrowseFilters): boolean {
  return Boolean(filters.q || filters.tag || LIST_FILTER_KEYS.some((k) => filters[k].length > 0));
}

/** Clears search text and filters but keeps the category and sort choice. */
export function clearedFilters(filters: BrowseFilters): BrowseFilters {
  const cleared = emptyFilters(filters.category);
  return { ...cleared, sort: filters.sort === "relevance" ? "recent" : filters.sort };
}
