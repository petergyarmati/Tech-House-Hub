import { z } from "zod";
import {
  DIFFICULTIES,
  LANGUAGES,
  RESOURCE_TYPES,
  VIDEO_STATUSES,
  VIDEO_TYPES,
} from "../taxonomy/controlled-values";
import { slugify } from "../slug";
import { parseTimestamp } from "../time";
import { parseYouTubeVideoId, youTubeWatchUrl } from "../youtube";

/**
 * Validation for curated video records and their chapters.
 * Shared by the admin forms (client) and the server actions that persist data:
 * the server must always re-run these schemas, never trust the client.
 */

const MAX_DURATION_SECONDS = 24 * 60 * 60;

/** Trimmed optional text; empty strings become null so "unknown" is stored as NULL. */
const optionalText = (max: number) =>
  z
    .string()
    .trim()
    .max(max, { error: `Must be at most ${max} characters` })
    .nullish()
    .transform((v) => (v ? v : null));

const httpsUrl = z
  .url({ protocol: /^https$/, error: "Must be a valid https:// URL" })
  .max(2048);

const optionalHttpsUrl = z
  .union([httpsUrl, z.literal("")])
  .nullish()
  .transform((v) => (v ? v : null));

const uniqueIds = z
  .array(z.uuid())
  .default([])
  .refine((ids) => new Set(ids).size === ids.length, { error: "Duplicate entries are not allowed" });

const secondsNumber = z
  .number({ error: "Enter a time like 265, 4:25 or 1:02:03" })
  .int({ error: "Time must be in whole seconds" })
  .min(0, { error: "Time cannot be negative" })
  .max(MAX_DURATION_SECONDS, { error: "Time is longer than 24 hours" });

/** Editor-entered time ("4:25", "265") to seconds; blank becomes null, garbage becomes NaN. */
function preprocessTimestamp(value: unknown) {
  if (typeof value !== "string") return value;
  if (value.trim() === "") return null;
  return parseTimestamp(value) ?? Number.NaN;
}

/** Required time: seconds as a number, or a timestamp such as "4:25". */
const timestampSeconds = z.preprocess(
  preprocessTimestamp,
  secondsNumber.nullish().refine((v) => v != null, { error: "Enter a time like 265, 4:25 or 1:02:03" }),
).transform((v) => v as number);

/** Optional time: blank, null or missing all mean "unknown". */
const optionalTimestampSeconds = z
  .preprocess(preprocessTimestamp, secondsNumber.nullish())
  .transform((v) => v ?? null);

// ---------------------------------------------------------------------------
// Chapters
// ---------------------------------------------------------------------------

export const chapterInputSchema = z
  .object({
    title: z.string().trim().min(1, { error: "Chapter title is required" }).max(200),
    startSeconds: timestampSeconds,
    endSeconds: optionalTimestampSeconds,
    description: optionalText(1000),
  })
  .refine((c) => c.endSeconds === null || c.endSeconds > c.startSeconds, {
    error: "End time must be after the start time",
    path: ["endSeconds"],
  });

export type ChapterInput = z.infer<typeof chapterInputSchema>;

export interface ChapterIssue {
  index: number;
  field: "startSeconds" | "endSeconds";
  message: string;
}

/**
 * Checks chapters against the video duration, when the duration is known.
 * Chapters with unknown duration are only checked by `chapterInputSchema`.
 */
export function findChapterDurationIssues(
  chapters: readonly Pick<ChapterInput, "startSeconds" | "endSeconds">[],
  durationSeconds: number | null | undefined,
): ChapterIssue[] {
  if (durationSeconds === null || durationSeconds === undefined) return [];
  const issues: ChapterIssue[] = [];
  chapters.forEach((chapter, index) => {
    if (chapter.startSeconds >= durationSeconds) {
      issues.push({
        index,
        field: "startSeconds",
        message: "Start time must be before the end of the video",
      });
    }
    if (chapter.endSeconds !== null && chapter.endSeconds > durationSeconds) {
      issues.push({
        index,
        field: "endSeconds",
        message: "End time cannot be after the end of the video",
      });
    }
  });
  return issues;
}

// ---------------------------------------------------------------------------
// Resources
// ---------------------------------------------------------------------------

export const videoResourceInputSchema = z.object({
  type: z.enum(RESOURCE_TYPES),
  url: optionalHttpsUrl,
  label: optionalText(120),
});

// ---------------------------------------------------------------------------
// Videos
// ---------------------------------------------------------------------------

export const videoInputSchema = z
  .object({
    /** A YouTube URL or bare 11-character video ID. */
    youtube: z.string().trim().min(1, { error: "A YouTube URL or video ID is required" }),
    title: z.string().trim().min(1, { error: "Title is required" }).max(200),
    channelId: z.uuid({ error: "Select a channel" }),
    thumbnailUrl: optionalHttpsUrl,
    editorialSummary: optionalText(2000),
    durationSeconds: optionalTimestampSeconds,
    publishedAt: z
      .union([z.iso.date({ error: "Use the format YYYY-MM-DD" }), z.literal("")])
      .nullish()
      .transform((v) => (v ? v : null)),
    language: z.enum(LANGUAGES).nullish().transform((v) => v ?? null),
    difficulty: z.enum(DIFFICULTIES).nullish().transform((v) => v ?? null),
    videoType: z.enum(VIDEO_TYPES).nullish().transform((v) => v ?? null),
    status: z.enum(VIDEO_STATUSES).default("draft"),
    embedAllowed: z.boolean().default(true),
    isFeatured: z.boolean().default(false),
    categoryIds: uniqueIds,
    primaryCategoryId: z.uuid().nullish().transform((v) => v ?? null),
    tagIds: uniqueIds,
    /** Tags typed by the editor that may not exist yet; created (by slug) on save. */
    newTagNames: z
      .array(z.string().trim().min(1).max(60))
      .max(20)
      .default([])
      .refine((names) => names.every((n) => slugify(n) !== ""), {
        error: "Tag names need at least one letter or digit",
      }),
    dawIds: uniqueIds,
    pluginIds: uniqueIds,
    resources: z.array(videoResourceInputSchema).max(10).default([]),
    chapters: z.array(chapterInputSchema).max(200).default([]),
  })
  .superRefine((video, ctx) => {
    if (!parseYouTubeVideoId(video.youtube)) {
      ctx.addIssue({
        code: "custom",
        path: ["youtube"],
        message: "Not a recognised YouTube video URL or ID",
      });
    }

    if (video.primaryCategoryId && !video.categoryIds.includes(video.primaryCategoryId)) {
      ctx.addIssue({
        code: "custom",
        path: ["primaryCategoryId"],
        message: "The primary category must be one of the selected categories",
      });
    }

    if (video.status === "published" && video.categoryIds.length === 0) {
      ctx.addIssue({
        code: "custom",
        path: ["categoryIds"],
        message: "A published video needs at least one category",
      });
    }

    for (const issue of findChapterDurationIssues(video.chapters, video.durationSeconds)) {
      ctx.addIssue({
        code: "custom",
        path: ["chapters", issue.index, issue.field],
        message: issue.message,
      });
    }
  })
  .transform(({ youtube, ...rest }) => {
    // Safe: superRefine has already rejected input whose ID does not parse.
    const youtubeVideoId = parseYouTubeVideoId(youtube) as string;
    return { ...rest, youtubeVideoId, url: youTubeWatchUrl(youtubeVideoId) };
  });

/** Raw form / request shape. */
export type VideoFormInput = z.input<typeof videoInputSchema>;
/** Validated, normalised shape ready to persist. */
export type ValidatedVideo = z.output<typeof videoInputSchema>;

// ---------------------------------------------------------------------------
// Channels
// ---------------------------------------------------------------------------

export const channelInputSchema = z.object({
  name: z.string().trim().min(1, { error: "Channel name is required" }).max(200),
  youtubeChannelId: z
    .union([
      z.string().trim().regex(/^UC[A-Za-z0-9_-]{22}$/, { error: "Not a valid YouTube channel ID" }),
      z.literal(""),
    ])
    .nullish()
    .transform((v) => (v ? v : null)),
  channelUrl: httpsUrl.refine(
    (u) => /^https:\/\/(www\.|m\.)?youtube\.com\//i.test(u),
    { error: "Must be a youtube.com channel URL" },
  ),
  description: optionalText(2000),
});

export type ValidatedChannel = z.output<typeof channelInputSchema>;
