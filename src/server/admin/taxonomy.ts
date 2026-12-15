/**
 * Editorial management of channels, categories, tags, DAWs and plugins.
 * Slugs are generated once from the name and kept stable on rename, so public
 * links (/categories/…, ?tag=…, ?daw=…) keep working.
 */
import { asc, count, eq, sql } from "drizzle-orm";
import { categories, channels, daws, plugins, tags, videos } from "@/db/schema";
import type { AnyPgDatabase } from "@/db/types";
import { slugify } from "@/lib/slug";
import type { CategoryInput, LookupInput, TagInput } from "@/lib/validation/taxonomy";
import type { ValidatedChannel } from "@/lib/validation/video";
import { AdminInputError, NotFoundError } from "./errors";

async function assertSlugFree(
  db: AnyPgDatabase,
  table: typeof categories | typeof tags | typeof daws | typeof plugins,
  slug: string,
) {
  const [existing] = await db.select({ name: table.name }).from(table).where(eq(table.slug, slug));
  if (existing) throw new AdminInputError({ name: `“${existing.name}” already exists.` });
}

function assertUpdated(rows: unknown[], what: string) {
  if (rows.length === 0) throw new NotFoundError(what);
}

// ---------------------------------------------------------------------------
// Channels
// ---------------------------------------------------------------------------

export async function listChannelsAdmin(db: AnyPgDatabase) {
  return db
    .select({
      id: channels.id,
      name: channels.name,
      channelUrl: channels.channelUrl,
      youtubeChannelId: channels.youtubeChannelId,
      description: channels.description,
      videoCount: sql<number>`(select count(*) from videos v where v.channel_id = "channels"."id")`.mapWith(Number),
    })
    .from(channels)
    .orderBy(asc(sql`lower(${channels.name})`));
}

async function assertChannelUnique(db: AnyPgDatabase, input: ValidatedChannel, exceptId?: string) {
  if (!input.youtubeChannelId) return;
  const [existing] = await db
    .select({ id: channels.id, name: channels.name })
    .from(channels)
    .where(eq(channels.youtubeChannelId, input.youtubeChannelId));
  if (existing && existing.id !== exceptId) {
    throw new AdminInputError({ youtubeChannelId: `Already used by “${existing.name}”.` });
  }
}

export async function createChannel(db: AnyPgDatabase, input: ValidatedChannel): Promise<string> {
  await assertChannelUnique(db, input);
  const [row] = await db.insert(channels).values(input).returning({ id: channels.id });
  return row!.id;
}

export async function updateChannel(db: AnyPgDatabase, id: string, input: ValidatedChannel) {
  await assertChannelUnique(db, input, id);
  assertUpdated(
    await db.update(channels).set(input).where(eq(channels.id, id)).returning({ id: channels.id }),
    "Channel",
  );
}

export async function deleteChannel(db: AnyPgDatabase, id: string) {
  const [{ n }] = await db.select({ n: count() }).from(videos).where(eq(videos.channelId, id));
  if (n > 0) {
    throw new AdminInputError({ channel: `This channel still has ${n} video(s). Reassign or archive them first.` });
  }
  assertUpdated(await db.delete(channels).where(eq(channels.id, id)).returning({ id: channels.id }), "Channel");
}

// ---------------------------------------------------------------------------
// Categories
// ---------------------------------------------------------------------------

export async function listCategoriesAdmin(db: AnyPgDatabase) {
  return db
    .select({
      id: categories.id,
      name: categories.name,
      slug: categories.slug,
      description: categories.description,
      groupKey: categories.groupKey,
      sortOrder: categories.sortOrder,
      isActive: categories.isActive,
      videoCount: sql<number>`(select count(*) from video_categories vc where vc.category_id = "categories"."id")`.mapWith(Number),
    })
    .from(categories)
    .orderBy(asc(categories.sortOrder), asc(categories.name));
}

export async function createCategory(db: AnyPgDatabase, input: CategoryInput): Promise<string> {
  const slug = slugify(input.name);
  await assertSlugFree(db, categories, slug);
  const [row] = await db
    .insert(categories)
    .values({ ...input, slug })
    .returning({ id: categories.id });
  return row!.id;
}

export async function updateCategory(db: AnyPgDatabase, id: string, input: CategoryInput) {
  assertUpdated(
    await db.update(categories).set(input).where(eq(categories.id, id)).returning({ id: categories.id }),
    "Category",
  );
}

// ---------------------------------------------------------------------------
// Tags
// ---------------------------------------------------------------------------

export async function listTagsAdmin(db: AnyPgDatabase) {
  return db
    .select({
      id: tags.id,
      name: tags.name,
      slug: tags.slug,
      description: tags.description,
      videoCount: sql<number>`(select count(*) from video_tags vt where vt.tag_id = "tags"."id")`.mapWith(Number),
    })
    .from(tags)
    .orderBy(asc(sql`lower(${tags.name})`));
}

export async function createTag(db: AnyPgDatabase, input: TagInput): Promise<string> {
  const slug = slugify(input.name);
  await assertSlugFree(db, tags, slug);
  const [row] = await db.insert(tags).values({ ...input, slug }).returning({ id: tags.id });
  return row!.id;
}

export async function updateTag(db: AnyPgDatabase, id: string, input: TagInput) {
  assertUpdated(await db.update(tags).set(input).where(eq(tags.id, id)).returning({ id: tags.id }), "Tag");
}

/** Removes the tag and its assignments (videos keep their other tags). */
export async function deleteTag(db: AnyPgDatabase, id: string) {
  assertUpdated(await db.delete(tags).where(eq(tags.id, id)).returning({ id: tags.id }), "Tag");
}

// ---------------------------------------------------------------------------
// DAWs and plugins
// ---------------------------------------------------------------------------

export type LookupKind = "daw" | "plugin";
const LOOKUP_TABLE = { daw: daws, plugin: plugins } as const;

export async function listLookupAdmin(db: AnyPgDatabase, kind: LookupKind) {
  const table = LOOKUP_TABLE[kind];
  const joinTable = kind === "daw" ? "video_daws" : "video_plugins";
  const column = kind === "daw" ? "daw_id" : "plugin_id";
  const tableName = kind === "daw" ? "daws" : "plugins";
  return db
    .select({
      id: table.id,
      name: table.name,
      slug: table.slug,
      sortOrder: table.sortOrder,
      videoCount: sql<number>`(select count(*) from ${sql.raw(joinTable)} j where j.${sql.raw(column)} = ${sql.raw(`"${tableName}"."id"`)})`.mapWith(Number),
    })
    .from(table)
    .orderBy(asc(table.sortOrder), asc(table.name));
}

export async function createLookup(db: AnyPgDatabase, kind: LookupKind, input: LookupInput) {
  const table = LOOKUP_TABLE[kind];
  const slug = slugify(input.name);
  await assertSlugFree(db, table, slug);
  const [row] = await db.insert(table).values({ ...input, slug }).returning({ id: table.id });
  return row!.id;
}

export async function updateLookup(db: AnyPgDatabase, kind: LookupKind, id: string, input: LookupInput) {
  const table = LOOKUP_TABLE[kind];
  assertUpdated(await db.update(table).set(input).where(eq(table.id, id)).returning({ id: table.id }), kind);
}

/** Removes the DAW / plugin and its assignments. */
export async function deleteLookup(db: AnyPgDatabase, kind: LookupKind, id: string) {
  const table = LOOKUP_TABLE[kind];
  assertUpdated(await db.delete(table).where(eq(table.id, id)).returning({ id: table.id }), kind);
}

// ---------------------------------------------------------------------------
// Options for the video form
// ---------------------------------------------------------------------------

export interface Option {
  id: string;
  name: string;
}

export async function getVideoFormOptions(db: AnyPgDatabase) {
  const [channelRows, categoryRows, tagRows, dawRows, pluginRows] = await Promise.all([
    db.select({ id: channels.id, name: channels.name }).from(channels).orderBy(asc(sql`lower(${channels.name})`)),
    db
      .select({ id: categories.id, name: categories.name, isActive: categories.isActive })
      .from(categories)
      .orderBy(asc(categories.sortOrder)),
    db.select({ id: tags.id, name: tags.name }).from(tags).orderBy(asc(sql`lower(${tags.name})`)),
    db.select({ id: daws.id, name: daws.name }).from(daws).orderBy(asc(daws.sortOrder)),
    db.select({ id: plugins.id, name: plugins.name }).from(plugins).orderBy(asc(plugins.sortOrder)),
  ]);
  return {
    channels: channelRows,
    categories: categoryRows,
    tags: tagRows,
    daws: dawRows,
    plugins: pluginRows,
  };
}
export type VideoFormOptions = Awaited<ReturnType<typeof getVideoFormOptions>>;
