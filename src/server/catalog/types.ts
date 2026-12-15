import type {
  Difficulty,
  Language,
  ResourceType,
  VideoStatus,
  VideoType,
} from "@/lib/taxonomy/controlled-values";

export interface TaxonomyRef {
  name: string;
  slug: string;
}

/** Compact data for a video card. Unknown metadata stays null. */
export interface VideoCardData {
  id: string;
  youtubeVideoId: string;
  title: string;
  thumbnailUrl: string;
  channelName: string;
  durationSeconds: number | null;
  difficulty: Difficulty | null;
  primaryCategory: TaxonomyRef | null;
  tags: TaxonomyRef[];
  daws: string[];
  plugins: string[];
}

export interface SearchResult {
  items: VideoCardData[];
  total: number;
  page: number;
  pageSize: number;
  pageCount: number;
}

export interface CategorySummary {
  id: string;
  name: string;
  slug: string;
  description: string;
  groupKey: string | null;
  videoCount: number;
}

export interface ChapterData {
  id: string;
  title: string;
  startSeconds: number;
  endSeconds: number | null;
  description: string | null;
}

export interface ResourceData {
  type: ResourceType;
  url: string | null;
  label: string | null;
}

export interface VideoDetail {
  id: string;
  youtubeVideoId: string;
  title: string;
  url: string;
  thumbnailUrl: string;
  editorialSummary: string | null;
  durationSeconds: number | null;
  publishedAt: string | null;
  language: Language | null;
  difficulty: Difficulty | null;
  videoType: VideoType | null;
  status: VideoStatus;
  embedAllowed: boolean;
  lastReviewedAt: Date | null;
  channel: { name: string; channelUrl: string };
  categories: TaxonomyRef[];
  tags: TaxonomyRef[];
  daws: TaxonomyRef[];
  plugins: TaxonomyRef[];
  chapters: ChapterData[];
  resources: ResourceData[];
}

export interface FilterOptions {
  daws: TaxonomyRef[];
  plugins: TaxonomyRef[];
}
