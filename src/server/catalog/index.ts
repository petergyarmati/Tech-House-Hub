import "server-only";
import { connection } from "next/server";
import type { BrowseFilters } from "@/lib/search/filters";
import { getDb } from "../db";
import * as q from "./queries";

/**
 * Catalogue reads for Server Components.
 *
 * Each call awaits `connection()` so it runs at request time, never during the
 * build: content is always fresh after an editor publishes, and builds do not
 * need database access. Callers render inside <Suspense>.
 * When the admin area can revalidate on save, hot reads can move to `use cache`.
 */
async function db() {
  await connection();
  return getDb();
}

export type * from "./types";

export const searchVideos = async (filters: BrowseFilters) => q.searchVideos(await db(), filters);
export const listRecentVideos = async (limit?: number) => q.listRecentVideos(await db(), limit);
export const listFeaturedVideos = async (limit?: number) => q.listFeaturedVideos(await db(), limit);
export const listCategories = async () => q.listCategories(await db());
export const getCategoryBySlug = async (slug: string) => q.getCategoryBySlug(await db(), slug);
export const getFilterOptions = async () => q.getFilterOptions(await db());
export const getTagBySlug = async (slug: string) => q.getTagBySlug(await db(), slug);
export const getVideoDetail = async (youtubeVideoId: string) =>
  q.getVideoDetail(await db(), youtubeVideoId);
export const getRelatedVideos = async (videoId: string, limit?: number) =>
  q.getRelatedVideos(await db(), videoId, limit);
