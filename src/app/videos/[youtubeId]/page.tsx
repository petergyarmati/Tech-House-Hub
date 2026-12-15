import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { cache, Suspense, type ReactNode } from "react";
import { Chip, SectionHeading } from "@/components/ui";
import { VideoGrid, VideoGridSkeleton } from "@/components/video-card";
import { VideoPlayer } from "@/components/video/video-player";
import { formatDate, formatDuration } from "@/lib/format";
import { browseHref, emptyFilters } from "@/lib/search/filters";
import {
  DIFFICULTY_LABELS,
  LANGUAGE_LABELS,
  RESOURCE_TYPE_LABELS,
  VIDEO_TYPE_LABELS,
} from "@/lib/taxonomy/controlled-values";
import { parseTimestamp } from "@/lib/time";
import { isYouTubeVideoId } from "@/lib/youtube";
import { getRelatedVideos, getVideoDetail, type VideoDetail } from "@/server/catalog";

const externalLinkProps = { target: "_blank", rel: "noopener noreferrer" } as const;

/** Shared by generateMetadata and the page: one query per request. */
const loadVideo = cache(async (youtubeId: string) =>
  isYouTubeVideoId(youtubeId) ? getVideoDetail(youtubeId) : null,
);

export async function generateMetadata({
  params,
}: PageProps<"/videos/[youtubeId]">): Promise<Metadata> {
  const { youtubeId } = await params;
  const video = await loadVideo(youtubeId);
  if (!video) return { title: "Tutorial not found" };
  return {
    title: video.title,
    description: video.editorialSummary ?? `A Tech House tutorial by ${video.channel.name}.`,
  };
}

export default function VideoPage({ params, searchParams }: PageProps<"/videos/[youtubeId]">) {
  return (
    <div className="mx-auto w-full max-w-7xl px-4 py-8 sm:px-6">
      <Suspense fallback={<VideoDetailSkeleton />}>
        <VideoContent params={params} searchParams={searchParams} />
      </Suspense>
    </div>
  );
}

function parseStart(value: string | string[] | undefined, video: VideoDetail): number {
  const raw = Array.isArray(value) ? value[0] : value;
  const seconds = raw ? parseTimestamp(raw.replace(/s$/, "")) : null;
  if (seconds === null) return 0;
  if (video.durationSeconds !== null && seconds >= video.durationSeconds) return 0;
  return seconds;
}

async function VideoContent({ params, searchParams }: PageProps<"/videos/[youtubeId]">) {
  const { youtubeId } = await params;
  const video = await loadVideo(youtubeId);
  if (!video) notFound();

  const { t } = await searchParams;
  const unavailable = video.status === "unavailable";
  const primaryCategory = video.categories[0];

  return (
    <article className="space-y-10">
      <nav aria-label="Breadcrumb" className="text-sm text-muted">
        <ol className="flex flex-wrap items-center gap-1.5">
          <li>
            <Link href="/browse" className="hover:text-foreground">
              Browse
            </Link>
          </li>
          {primaryCategory ? (
            <>
              <li aria-hidden="true">/</li>
              <li>
                <Link href={`/categories/${primaryCategory.slug}`} className="hover:text-foreground">
                  {primaryCategory.name}
                </Link>
              </li>
            </>
          ) : null}
        </ol>
      </nav>

      <div className="grid gap-8 lg:grid-cols-[minmax(0,1fr)_20rem]">
        <div className="min-w-0 space-y-6">
          <header className="space-y-2">
            <h1 className="text-2xl leading-tight font-semibold tracking-tight">{video.title}</h1>
            <p className="text-sm text-muted">
              By{" "}
              <a
                href={video.channel.channelUrl}
                {...externalLinkProps}
                className="text-foreground underline-offset-4 hover:underline"
              >
                {video.channel.name}
                <span className="sr-only"> (YouTube channel, opens in a new tab)</span>
              </a>
            </p>
          </header>

          {unavailable ? (
            <div role="note" className="rounded-lg border border-amber-400/40 bg-amber-400/10 p-4 text-sm">
              This video has been marked as unavailable on YouTube. The original link is kept for
              reference and may no longer work.
            </div>
          ) : null}

          <VideoPlayer
            youtubeVideoId={video.youtubeVideoId}
            title={video.title}
            thumbnailUrl={video.thumbnailUrl}
            embedAllowed={video.embedAllowed && !unavailable}
            initialStart={parseStart(t, video)}
            chapters={video.chapters}
          />
        </div>

        <aside className="space-y-6" aria-label="Tutorial details">
          {video.editorialSummary ? (
            <section aria-labelledby="summary-heading" className="space-y-2">
              <h2 id="summary-heading" className="text-sm font-semibold">
                Why it’s in the library
              </h2>
              <p className="text-sm leading-relaxed text-muted">{video.editorialSummary}</p>
            </section>
          ) : null}

          <MetadataList video={video} />

          {video.categories.length ? (
            <TaxonomySection id="categories-heading" title="Categories">
              {video.categories.map((c) => (
                <li key={c.slug}>
                  <Chip href={`/categories/${c.slug}`} tone="accent">
                    {c.name}
                  </Chip>
                </li>
              ))}
            </TaxonomySection>
          ) : null}

          {video.tags.length ? (
            <TaxonomySection id="tags-heading" title="Techniques">
              {video.tags.map((tag) => (
                <li key={tag.slug}>
                  <Chip href={browseHref({ ...emptyFilters(), tag: tag.slug })}>{tag.name}</Chip>
                </li>
              ))}
            </TaxonomySection>
          ) : null}

          {video.resources.length ? (
            <section aria-labelledby="resources-heading" className="space-y-2">
              <h2 id="resources-heading" className="text-sm font-semibold">
                Resources from the creator
              </h2>
              <ul className="space-y-1 text-sm">
                {video.resources.map((resource, i) => {
                  const label = resource.label ?? RESOURCE_TYPE_LABELS[resource.type];
                  return (
                    <li key={i}>
                      {resource.url ? (
                        <a
                          href={resource.url}
                          target="_blank"
                          rel="noopener noreferrer nofollow"
                          className="text-accent underline-offset-4 hover:underline"
                        >
                          {label}
                          <span className="sr-only"> (opens in a new tab)</span>
                        </a>
                      ) : (
                        <span className="text-muted">
                          {label} <span className="text-xs">(see the video description)</span>
                        </span>
                      )}
                    </li>
                  );
                })}
              </ul>
            </section>
          ) : null}

          <a
            href={video.url}
            {...externalLinkProps}
            className="block rounded-md border border-white/15 px-4 py-2 text-center text-sm hover:border-white/30"
          >
            Open the original on YouTube
            <span className="sr-only"> (opens in a new tab)</span>
          </a>
        </aside>
      </div>

      <section aria-labelledby="related-heading">
        <SectionHeading id="related-heading">Related tutorials</SectionHeading>
        <Suspense fallback={<VideoGridSkeleton count={4} />}>
          <RelatedVideos videoId={video.id} />
        </Suspense>
      </section>
    </article>
  );
}

function TaxonomySection({ id, title, children }: { id: string; title: string; children: ReactNode }) {
  return (
    <section aria-labelledby={id} className="space-y-2">
      <h2 id={id} className="text-sm font-semibold">
        {title}
      </h2>
      <ul className="flex flex-wrap gap-1.5">{children}</ul>
    </section>
  );
}

/** Known values are shown as facts; unknown values say so instead of guessing. */
function MetadataList({ video }: { video: VideoDetail }) {
  const unknown = <span className="text-muted/60">Not specified</span>;
  const rows: [string, ReactNode][] = [
    ["Duration", video.durationSeconds !== null ? formatDuration(video.durationSeconds) : unknown],
    ["Difficulty", video.difficulty ? DIFFICULTY_LABELS[video.difficulty] : unknown],
    ["Type", video.videoType ? VIDEO_TYPE_LABELS[video.videoType] : unknown],
    ["Language", video.language ? LANGUAGE_LABELS[video.language] ?? video.language : unknown],
    ["DAW", video.daws.length ? video.daws.map((d) => d.name).join(", ") : unknown],
    ["Plugins", video.plugins.length ? video.plugins.map((p) => p.name).join(", ") : unknown],
    ["Published", video.publishedAt ? formatDate(video.publishedAt) : unknown],
  ];
  return (
    <dl className="grid grid-cols-[6rem_1fr] gap-x-3 gap-y-2 rounded-lg border border-white/8 bg-surface p-4 text-sm">
      {rows.map(([label, value]) => (
        <div key={label} className="contents">
          <dt className="text-muted">{label}</dt>
          <dd>{value}</dd>
        </div>
      ))}
    </dl>
  );
}

async function RelatedVideos({ videoId }: { videoId: string }) {
  const related = await getRelatedVideos(videoId, 4);
  if (related.length === 0) {
    return <p className="text-sm text-muted">No related tutorials in the library yet.</p>;
  }
  return <VideoGrid videos={related} label="Related tutorials" />;
}

function VideoDetailSkeleton() {
  return (
    <div role="status" className="space-y-6">
      <span className="sr-only">Loading tutorial…</span>
      <div aria-hidden="true" className="grid gap-8 lg:grid-cols-[minmax(0,1fr)_20rem]">
        <div className="space-y-4">
          <div className="h-8 w-3/4 animate-pulse rounded bg-white/10" />
          <div className="aspect-video animate-pulse rounded-lg bg-white/5" />
        </div>
        <div className="h-80 animate-pulse rounded-lg bg-white/5" />
      </div>
    </div>
  );
}
