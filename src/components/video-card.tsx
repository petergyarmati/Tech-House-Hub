import Image from "next/image";
import Link from "next/link";
import type { VideoCardData } from "@/server/catalog/types";
import { formatTimestamp } from "@/lib/time";
import { DIFFICULTY_LABELS } from "@/lib/taxonomy/controlled-values";
import { Chip } from "./ui";

export function VideoCard({ video }: { video: VideoCardData }) {
  const tools = [...video.daws, ...video.plugins].slice(0, 3);

  return (
    <article className="group relative flex w-full flex-col overflow-hidden rounded-lg border border-white/8 bg-surface transition-colors focus-within:border-white/25 hover:border-white/25">
      <div className="relative aspect-video overflow-hidden bg-black">
        {/* Served directly by YouTube; not proxied or re-hosted. */}
        <Image
          src={video.thumbnailUrl}
          alt=""
          fill
          unoptimized
          sizes="(min-width: 1024px) 25vw, (min-width: 640px) 50vw, 100vw"
          className="object-cover opacity-90 transition-opacity group-hover:opacity-100"
        />
        {video.durationSeconds !== null ? (
          <span className="absolute right-2 bottom-2 rounded bg-black/80 px-1.5 py-0.5 font-mono text-xs">
            <span className="sr-only">Duration </span>
            {formatTimestamp(video.durationSeconds)}
          </span>
        ) : null}
      </div>

      <div className="flex flex-1 flex-col gap-2 p-3">
        {video.primaryCategory ? (
          <p className="font-mono text-[11px] tracking-wider text-accent uppercase">
            {video.primaryCategory.name}
          </p>
        ) : null}
        <h3 className="line-clamp-2 text-sm leading-snug font-medium">
          {/* The whole card is clickable through this link's ::after overlay. */}
          <Link
            href={`/videos/${video.youtubeVideoId}`}
            className="after:absolute after:inset-0 focus-visible:outline-none"
          >
            {video.title}
          </Link>
        </h3>
        <p className="text-xs text-muted">{video.channelName}</p>

        {video.difficulty || tools.length ? (
          <div className="mt-auto flex flex-wrap gap-1.5 pt-1">
            {video.difficulty ? <Chip>{DIFFICULTY_LABELS[video.difficulty]}</Chip> : null}
            {tools.map((tool) => (
              <Chip key={tool}>{tool}</Chip>
            ))}
          </div>
        ) : null}
      </div>
    </article>
  );
}

export function VideoGrid({ videos, label }: { videos: VideoCardData[]; label?: string }) {
  return (
    <ul
      aria-label={label}
      className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4"
    >
      {videos.map((video) => (
        <li key={video.id} className="flex">
          <VideoCard video={video} />
        </li>
      ))}
    </ul>
  );
}

export function VideoGridSkeleton({ count = 8 }: { count?: number }) {
  return (
    <div role="status" aria-live="polite">
      <span className="sr-only">Loading tutorials…</span>
      <div
        aria-hidden="true"
        className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4"
      >
        {Array.from({ length: count }, (_, i) => (
          <div key={i} className="overflow-hidden rounded-lg border border-white/8 bg-surface">
            <div className="aspect-video animate-pulse bg-white/5" />
            <div className="space-y-2 p-3">
              <div className="h-3 w-1/3 animate-pulse rounded bg-white/5" />
              <div className="h-4 w-5/6 animate-pulse rounded bg-white/10" />
              <div className="h-3 w-1/2 animate-pulse rounded bg-white/5" />
            </div>
          </div>
        ))}
      </div>
    </div>
  );
}
