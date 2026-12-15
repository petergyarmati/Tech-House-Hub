import { describe, expect, it } from "vitest";
import {
  channelInputSchema,
  chapterInputSchema,
  findChapterDurationIssues,
  videoInputSchema,
  type VideoFormInput,
} from "./video";

// Placeholder identifiers for validation tests only; not real records.
const VIDEO_ID = "Abc_123-xyZ";
const CHANNEL_ID = "6f1c2d3e-4b5a-4c6d-8e7f-0a1b2c3d4e5f";
const CATEGORY_A = "0b6d7a3c-1d2e-4f30-9a1b-2c3d4e5f6a7b";
const CATEGORY_B = "1c7e8b4d-2e3f-4a41-8b2c-3d4e5f6a7b8c";

function baseInput(overrides: Partial<VideoFormInput> = {}): VideoFormInput {
  return {
    youtube: `https://youtu.be/${VIDEO_ID}`,
    title: "  Sample tutorial title  ",
    channelId: CHANNEL_ID,
    ...overrides,
  };
}

function issuePaths(input: VideoFormInput): string[] {
  const result = videoInputSchema.safeParse(input);
  if (result.success) return [];
  return result.error.issues.map((i) => i.path.join("."));
}

describe("videoInputSchema", () => {
  it("normalises a minimal draft and stores unknown metadata as null", () => {
    const video = videoInputSchema.parse(baseInput());
    expect(video).toMatchObject({
      youtubeVideoId: VIDEO_ID,
      url: `https://www.youtube.com/watch?v=${VIDEO_ID}`,
      title: "Sample tutorial title",
      status: "draft",
      editorialSummary: null,
      durationSeconds: null,
      publishedAt: null,
      language: null,
      difficulty: null,
      videoType: null,
      thumbnailUrl: null,
      embedAllowed: true,
      categoryIds: [],
      chapters: [],
    });
    expect(video).not.toHaveProperty("youtube");
  });

  it("converts empty form strings to null", () => {
    const video = videoInputSchema.parse(
      baseInput({ editorialSummary: "   ", publishedAt: "", thumbnailUrl: "" }),
    );
    expect(video.editorialSummary).toBeNull();
    expect(video.publishedAt).toBeNull();
    expect(video.thumbnailUrl).toBeNull();
  });

  it("treats a blank duration as unknown", () => {
    const parsed = videoInputSchema.parse(baseInput({ durationSeconds: "" }));
    expect(parsed.durationSeconds).toBeNull();
  });

  it("accepts duration as an editor timestamp", () => {
    expect(videoInputSchema.parse(baseInput({ durationSeconds: "1:02:03" })).durationSeconds).toBe(
      3723,
    );
  });

  it("rejects invalid YouTube input", () => {
    expect(issuePaths(baseInput({ youtube: "https://vimeo.com/123" }))).toContain("youtube");
  });

  it("rejects unknown controlled values", () => {
    const paths = issuePaths(
      baseInput({
        difficulty: "expert" as never,
        language: "de" as never,
        videoType: "vlog" as never,
        status: "live" as never,
      }),
    );
    expect(paths).toEqual(expect.arrayContaining(["difficulty", "language", "videoType", "status"]));
  });

  it("requires at least one category to publish", () => {
    expect(issuePaths(baseInput({ status: "published" }))).toContain("categoryIds");
    expect(issuePaths(baseInput({ status: "published", categoryIds: [CATEGORY_A] }))).toEqual([]);
  });

  it("supports multiple categories and requires the primary one to be selected", () => {
    const video = videoInputSchema.parse(
      baseInput({ categoryIds: [CATEGORY_A, CATEGORY_B], primaryCategoryId: CATEGORY_B }),
    );
    expect(video.categoryIds).toEqual([CATEGORY_A, CATEGORY_B]);
    expect(issuePaths(baseInput({ categoryIds: [CATEGORY_A], primaryCategoryId: CATEGORY_B }))).toContain(
      "primaryCategoryId",
    );
  });

  it("rejects duplicate taxonomy assignments", () => {
    expect(issuePaths(baseInput({ tagIds: [CATEGORY_A, CATEGORY_A] }))).toContain("tagIds");
  });

  it("only accepts https URLs for thumbnails and resources", () => {
    expect(issuePaths(baseInput({ thumbnailUrl: "http://example.com/x.jpg" }))).toContain(
      "thumbnailUrl",
    );
    expect(
      issuePaths(baseInput({ resources: [{ type: "presets", url: "javascript:alert(1)" }] })),
    ).toContain("resources.0.url");
  });

  it("validates chapters against the known duration", () => {
    const paths = issuePaths(
      baseInput({
        durationSeconds: 600,
        chapters: [
          { title: "Intro", startSeconds: "0:00", endSeconds: "1:00" },
          { title: "Too late", startSeconds: "10:00" },
          { title: "Overruns", startSeconds: "9:00", endSeconds: "10:30" },
        ],
      }),
    );
    expect(paths).toEqual(["chapters.1.startSeconds", "chapters.2.endSeconds"]);
  });

  it("allows chapters when the duration is unknown", () => {
    const video = videoInputSchema.parse(
      baseInput({ chapters: [{ title: "Bass groove", startSeconds: "4:25" }] }),
    );
    expect(video.chapters[0]).toEqual({
      title: "Bass groove",
      startSeconds: 265,
      endSeconds: null,
      description: null,
    });
  });
});

describe("chapterInputSchema", () => {
  it("rejects negative and malformed times", () => {
    expect(chapterInputSchema.safeParse({ title: "x", startSeconds: -1 }).success).toBe(false);
    expect(chapterInputSchema.safeParse({ title: "x", startSeconds: "4:61" }).success).toBe(false);
    expect(chapterInputSchema.safeParse({ title: "x", startSeconds: 1.5 }).success).toBe(false);
  });

  it("treats a blank end time as no end time (form submissions)", () => {
    const parsed = chapterInputSchema.parse({ title: "Groove", startSeconds: "4:25", endSeconds: "" });
    expect(parsed).toMatchObject({ startSeconds: 265, endSeconds: null });
  });

  it("requires a start time, even when it is submitted blank", () => {
    const result = chapterInputSchema.safeParse({ title: "Groove", startSeconds: "  " });
    expect(result.success).toBe(false);
    expect(result.error?.issues.map((i) => i.path.join("."))).toEqual(["startSeconds"]);
  });

  it("requires the end time to be after the start time", () => {
    const result = chapterInputSchema.safeParse({ title: "x", startSeconds: 60, endSeconds: 60 });
    expect(result.success).toBe(false);
    expect(result.error?.issues[0]?.path).toEqual(["endSeconds"]);
  });

  it("requires a title", () => {
    expect(chapterInputSchema.safeParse({ title: "  ", startSeconds: 0 }).success).toBe(false);
  });
});

describe("findChapterDurationIssues", () => {
  it("returns nothing when the duration is unknown", () => {
    expect(findChapterDurationIssues([{ startSeconds: 99999, endSeconds: null }], null)).toEqual([]);
  });

  it("allows a chapter that ends exactly at the end of the video", () => {
    expect(findChapterDurationIssues([{ startSeconds: 0, endSeconds: 300 }], 300)).toEqual([]);
  });
});

describe("channelInputSchema", () => {
  it("accepts a YouTube channel URL and optional channel ID", () => {
    const channel = channelInputSchema.parse({
      name: "Sample Channel",
      channelUrl: "https://www.youtube.com/@samplechannel",
      youtubeChannelId: "",
    });
    expect(channel.youtubeChannelId).toBeNull();
  });

  it("rejects non-YouTube channel URLs and malformed IDs", () => {
    expect(
      channelInputSchema.safeParse({ name: "x", channelUrl: "https://example.com/@x" }).success,
    ).toBe(false);
    expect(
      channelInputSchema.safeParse({
        name: "x",
        channelUrl: "https://www.youtube.com/@x",
        youtubeChannelId: "not-an-id",
      }).success,
    ).toBe(false);
  });
});
