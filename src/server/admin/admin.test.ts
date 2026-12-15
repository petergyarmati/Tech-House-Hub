/**
 * Admin write-side tests against real migrations on PGlite.
 * All records are placeholder fixtures, not real videos or creators.
 */
import { PGlite } from "@electric-sql/pglite";
import { eq } from "drizzle-orm";
import { drizzle, type PgliteDatabase } from "drizzle-orm/pglite";
import { migrate } from "drizzle-orm/pglite/migrator";
import { beforeEach, describe, expect, it } from "vitest";
import * as schema from "@/db/schema";
import { seedTaxonomy } from "@/db/seed-taxonomy";
import { parseBrowseFilters } from "@/lib/search/filters";
import { videoInputSchema, type VideoFormInput } from "@/lib/validation/video";
import { getVideoDetail, searchVideos } from "../catalog/queries";
import { AdminInputError } from "./errors";
import {
  createCategory,
  createChannel,
  createLookup,
  createTag,
  deleteChannel,
  deleteLookup,
  deleteTag,
  getVideoFormOptions,
  listLookupAdmin,
  listTagsAdmin,
  updateCategory,
} from "./taxonomy";
import {
  countVideosByStatus,
  getVideoForEdit,
  listAdminVideos,
  markVideoReviewed,
  saveVideo,
  setVideoStatus,
} from "./videos";

let db: PgliteDatabase<typeof schema>;
let channelId: string;
let ids: Record<string, string>;

beforeEach(async () => {
  db = drizzle(new PGlite(), { schema });
  await migrate(db, { migrationsFolder: "./drizzle" });
  await seedTaxonomy(db);
  channelId = await createChannel(db, {
    name: "Fixture Channel",
    channelUrl: "https://www.youtube.com/@fixture",
    youtubeChannelId: null,
    description: null,
  });
  const slugId = async (table: typeof schema.categories | typeof schema.daws | typeof schema.plugins, slug: string) =>
    (await db.select({ id: table.id }).from(table).where(eq(table.slug, slug)))[0]!.id;
  ids = {
    rolling: await slugId(schema.categories, "rolling-basslines"),
    kick: await slugId(schema.categories, "kick-and-bass"),
    fl: await slugId(schema.daws, "fl-studio"),
    serum: await slugId(schema.plugins, "serum"),
  };
});

function input(overrides: Partial<VideoFormInput> = {}) {
  return videoInputSchema.parse({
    youtube: "https://youtu.be/FIXTURE0001",
    title: "Fixture tutorial",
    channelId,
    ...overrides,
  });
}

async function expectFieldError(promise: Promise<unknown>, field: string) {
  const error = await promise.catch((e: unknown) => e);
  expect(error).toBeInstanceOf(AdminInputError);
  expect(Object.keys((error as AdminInputError).fieldErrors)).toContain(field);
}

describe("saveVideo", () => {
  it("creates a draft with full taxonomy, new tags, chapters and resources", async () => {
    const id = await saveVideo(
      db,
      input({
        durationSeconds: "12:00",
        categoryIds: [ids.rolling!, ids.kick!],
        primaryCategoryId: ids.kick,
        newTagNames: ["Offbeat bass", "offbeat  BASS", "Sidechain"],
        dawIds: [ids.fl!],
        pluginIds: [ids.serum!],
        chapters: [
          { title: "Groove", startSeconds: "4:25" },
          { title: "Intro", startSeconds: 0, endSeconds: 30 },
        ],
        resources: [{ type: "presets", url: "https://example.com/presets", label: "Free presets" }],
      }),
    );

    const saved = await getVideoForEdit(db, id);
    expect(saved).toMatchObject({
      youtubeVideoId: "FIXTURE0001",
      status: "draft",
      durationSeconds: 720,
      primaryCategoryId: ids.kick,
      dawIds: [ids.fl],
      pluginIds: [ids.serum],
      chapters: [
        { title: "Groove", startSeconds: 265, endSeconds: null },
        { title: "Intro", startSeconds: 0, endSeconds: 30 },
      ],
      resources: [{ type: "presets", url: "https://example.com/presets", label: "Free presets" }],
    });
    expect(saved!.categoryIds.sort()).toEqual([ids.rolling, ids.kick].sort());
    // "Offbeat bass" and "offbeat  BASS" share a slug, so only two tags exist.
    expect((await listTagsAdmin(db)).map((t) => [t.slug, t.videoCount])).toEqual([
      ["offbeat-bass", 1],
      ["sidechain", 1],
    ]);
  });

  it("keeps drafts out of the public catalogue until published", async () => {
    const id = await saveVideo(db, input({ categoryIds: [ids.rolling!] }));
    expect((await searchVideos(db, parseBrowseFilters({}))).total).toBe(0);
    await setVideoStatus(db, id, "published");
    expect((await searchVideos(db, parseBrowseFilters({}))).total).toBe(1);
    await setVideoStatus(db, id, "draft"); // unpublish
    expect((await searchVideos(db, parseBrowseFilters({}))).total).toBe(0);
  });

  it("replaces relations on update instead of appending", async () => {
    const id = await saveVideo(
      db,
      input({ categoryIds: [ids.rolling!], newTagNames: ["Sidechain"], chapters: [{ title: "A", startSeconds: 1 }] }),
    );
    await saveVideo(
      db,
      input({ title: "Renamed", categoryIds: [ids.kick!], chapters: [{ title: "B", startSeconds: 2 }] }),
      id,
    );
    const saved = await getVideoForEdit(db, id);
    expect(saved).toMatchObject({ title: "Renamed", categoryIds: [ids.kick], tagIds: [] });
    expect(saved!.chapters.map((c) => c.title)).toEqual(["B"]);
  });

  it("rejects a YouTube video that is already in the library", async () => {
    await saveVideo(db, input());
    await expectFieldError(saveVideo(db, input({ youtube: "FIXTURE0001" })), "youtube");
  });

  it("allows re-saving the same video", async () => {
    const id = await saveVideo(db, input());
    await expect(saveVideo(db, input({ title: "Again" }), id)).resolves.toBe(id);
  });

  it("rejects references that no longer exist", async () => {
    await expectFieldError(
      saveVideo(db, input({ categoryIds: ["00000000-0000-4000-8000-000000000000"] })),
      "categoryIds",
    );
    await expectFieldError(
      saveVideo(db, input({ channelId: "00000000-0000-4000-8000-000000000000" })),
      "channelId",
    );
  });

  it("rolls back everything when part of the save fails", async () => {
    const id = await saveVideo(db, input({ categoryIds: [ids.rolling!] }));
    await expect(
      saveVideo(db, input({ title: "Should not stick", dawIds: ["00000000-0000-4000-8000-000000000000"] }), id),
    ).rejects.toBeInstanceOf(AdminInputError);
    expect((await getVideoForEdit(db, id))!.title).toBe("Fixture tutorial");
  });
});

describe("editorial status", () => {
  it("refuses to publish a video without categories", async () => {
    const id = await saveVideo(db, input());
    await expectFieldError(setVideoStatus(db, id, "published"), "status");
  });

  it("keeps unavailable videos reachable on the detail page but out of listings", async () => {
    const id = await saveVideo(db, input({ categoryIds: [ids.rolling!], status: "published" }));
    await setVideoStatus(db, id, "unavailable");
    expect((await getVideoDetail(db, "FIXTURE0001"))?.status).toBe("unavailable");
    expect((await searchVideos(db, parseBrowseFilters({}))).total).toBe(0);
  });

  it("records review time and counts by status", async () => {
    const id = await saveVideo(db, input());
    await saveVideo(db, input({ youtube: "FIXTURE0002", status: "needs_review" }));
    const at = new Date("2026-12-01T10:00:00Z");
    await markVideoReviewed(db, id, at);
    expect((await getVideoForEdit(db, id))!.lastReviewedAt).toEqual(at);
    expect(await countVideosByStatus(db)).toMatchObject({ draft: 1, needs_review: 1, published: 0 });
  });

  it("lists and searches videos for editors, escaping LIKE wildcards", async () => {
    await saveVideo(db, input({ title: "100% groove" }));
    await saveVideo(db, input({ youtube: "FIXTURE0002", title: "Other", status: "archived" }));
    expect((await listAdminVideos(db, { q: "100%" })).map((v) => v.title)).toEqual(["100% groove"]);
    expect((await listAdminVideos(db, { q: "%" })).map((v) => v.title)).toEqual(["100% groove"]);
    expect((await listAdminVideos(db, { status: "archived" })).map((v) => v.title)).toEqual(["Other"]);
    expect((await listAdminVideos(db, { q: "FIXTURE0002" })).map((v) => v.title)).toEqual(["Other"]);
  });
});

describe("taxonomy management", () => {
  it("refuses duplicate names by slug", async () => {
    await createTag(db, { name: "Ghost notes", description: null });
    await expectFieldError(createTag(db, { name: "ghost-notes", description: null }), "name");
    await expectFieldError(
      createCategory(db, { name: "Kick & Bass", description: "Duplicate of a seeded category", groupKey: null, sortOrder: 1, isActive: true }),
      "name",
    );
  });

  it("keeps the category slug stable when renaming", async () => {
    await updateCategory(db, ids.rolling!, {
      name: "Rolling Bass",
      description: "Renamed by an editor in a test.",
      groupKey: "rhythm-low-end",
      sortOrder: 5,
      isActive: false,
    });
    const [row] = await db.select().from(schema.categories).where(eq(schema.categories.id, ids.rolling!));
    expect(row).toMatchObject({ name: "Rolling Bass", slug: "rolling-basslines", isActive: false, sortOrder: 5 });
  });

  it("will not delete a channel that still has videos", async () => {
    await saveVideo(db, input());
    await expectFieldError(deleteChannel(db, channelId), "channel");
  });

  it("deletes tags and lookups along with their assignments only", async () => {
    const id = await saveVideo(db, input({ newTagNames: ["Temp"], dawIds: [ids.fl!] }));
    const [tag] = await listTagsAdmin(db);
    await deleteTag(db, tag!.id);
    await deleteLookup(db, "daw", ids.fl!);
    const saved = await getVideoForEdit(db, id);
    expect(saved).toMatchObject({ tagIds: [], dawIds: [] });
  });

  it("creates DAWs and plugins with usage counts", async () => {
    await createLookup(db, "plugin", { name: "Phase Plant", sortOrder: 70 });
    await saveVideo(db, input({ pluginIds: [ids.serum!] }));
    const rows = await listLookupAdmin(db, "plugin");
    expect(rows.find((r) => r.slug === "phase-plant")).toMatchObject({ videoCount: 0 });
    expect(rows.find((r) => r.slug === "serum")).toMatchObject({ videoCount: 1 });
  });

  it("provides form options including inactive categories", async () => {
    const options = await getVideoFormOptions(db);
    expect(options.categories).toHaveLength(10);
    expect(options.channels).toEqual([{ id: channelId, name: "Fixture Channel" }]);
  });
});
