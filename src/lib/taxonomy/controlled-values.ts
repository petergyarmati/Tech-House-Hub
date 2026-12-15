/**
 * Controlled vocabularies used across the library.
 *
 * Values that are stable and drive application logic (difficulty, video type,
 * editorial status, resource type) are fixed here and mirrored by Postgres
 * enums in `src/db/schema.ts`. Values editors are expected to extend
 * (DAWs, plugins, categories, tags) live in database tables; the lists below
 * for those are only the initial seed.
 */

export const DIFFICULTIES = ["beginner", "intermediate", "advanced"] as const;
export type Difficulty = (typeof DIFFICULTIES)[number];

export const DIFFICULTY_LABELS: Record<Difficulty, string> = {
  beginner: "Beginner",
  intermediate: "Intermediate",
  advanced: "Advanced",
};

export const VIDEO_TYPES = [
  "tutorial",
  "technique",
  "full_track",
  "masterclass",
  "breakdown",
  "workflow",
] as const;
export type VideoType = (typeof VIDEO_TYPES)[number];

export const VIDEO_TYPE_LABELS: Record<VideoType, string> = {
  tutorial: "Tutorial",
  technique: "Technique",
  full_track: "Full Track",
  masterclass: "Masterclass",
  breakdown: "Breakdown",
  workflow: "Workflow",
};

/**
 * Editorial status of a video record.
 * `archived` is an addition to the brief's list so editors can retire a record
 * without deleting it (the brief asks for an "archive" admin action).
 */
export const VIDEO_STATUSES = [
  "draft",
  "published",
  "needs_review",
  "unavailable",
  "archived",
] as const;
export type VideoStatus = (typeof VIDEO_STATUSES)[number];

export const VIDEO_STATUS_LABELS: Record<VideoStatus, string> = {
  draft: "Draft",
  published: "Published",
  needs_review: "Needs review",
  unavailable: "Unavailable",
  archived: "Archived",
};

/** Only these statuses are visible to the public. */
export const PUBLIC_VIDEO_STATUSES = ["published"] as const satisfies readonly VideoStatus[];

export const LEARNING_PATH_STATUSES = ["draft", "published", "archived"] as const;
export type LearningPathStatus = (typeof LEARNING_PATH_STATUSES)[number];

/**
 * Tutorial language, stored as a lowercase ISO 639-1 code, or `other`.
 * Kept as validated text (not a DB enum) so adding a language needs no migration.
 */
export const LANGUAGES = ["en", "hu", "other"] as const;
export type Language = (typeof LANGUAGES)[number];

export const LANGUAGE_LABELS: Record<Language, string> = {
  en: "English",
  hu: "Hungarian",
  other: "Other",
};

/** Resources a creator explicitly provides alongside a video. No rows = none / unknown. */
export const RESOURCE_TYPES = [
  "project_file",
  "presets",
  "samples",
  "downloadable_resources",
] as const;
export type ResourceType = (typeof RESOURCE_TYPES)[number];

export const RESOURCE_TYPE_LABELS: Record<ResourceType, string> = {
  project_file: "Project File",
  presets: "Presets",
  samples: "Samples",
  downloadable_resources: "Downloadable Resources",
};

/** Duration filter buckets. Bounds are in seconds; `max` is exclusive. */
export const DURATION_BUCKETS = [
  { key: "under-5", label: "Under 5 min", min: 0, max: 5 * 60 },
  { key: "5-15", label: "5–15 min", min: 5 * 60, max: 15 * 60 },
  { key: "15-30", label: "15–30 min", min: 15 * 60, max: 30 * 60 },
  { key: "30-plus", label: "30+ min", min: 30 * 60, max: null },
] as const;
export type DurationBucketKey = (typeof DURATION_BUCKETS)[number]["key"];

export interface SeedLookupValue {
  name: string;
  slug: string;
  sortOrder: number;
}

/** Initial DAW list (editable later through the admin area). */
export const SEED_DAWS: readonly SeedLookupValue[] = [
  { name: "FL Studio", slug: "fl-studio", sortOrder: 10 },
  { name: "Ableton Live", slug: "ableton-live", sortOrder: 20 },
  { name: "Logic Pro", slug: "logic-pro", sortOrder: 30 },
  { name: "Bitwig Studio", slug: "bitwig-studio", sortOrder: 40 },
  { name: "Other", slug: "other", sortOrder: 1000 },
];

/** Initial plugin / instrument list (editable later through the admin area). */
export const SEED_PLUGINS: readonly SeedLookupValue[] = [
  { name: "Serum", slug: "serum", sortOrder: 10 },
  { name: "Diva", slug: "diva", sortOrder: 20 },
  { name: "Sylenth1", slug: "sylenth1", sortOrder: 30 },
  { name: "Vital", slug: "vital", sortOrder: 40 },
  { name: "Operator", slug: "operator", sortOrder: 50 },
  { name: "Stock Plugins", slug: "stock-plugins", sortOrder: 60 },
  { name: "Other", slug: "other", sortOrder: 1000 },
];
