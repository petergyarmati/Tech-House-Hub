"use client";

import Image from "next/image";
import { useRef, useState, type MouseEvent } from "react";
import { formatTimestamp } from "@/lib/time";
import { youTubeEmbedUrl, youTubeWatchUrl } from "@/lib/youtube";
import type { ChapterData } from "@/server/catalog/types";

const externalLinkProps = { target: "_blank", rel: "noopener noreferrer" } as const;

/**
 * Official YouTube embed plus a chapter list. Chapters are links to `?t=<seconds>`
 * so they work without JavaScript; with JavaScript they seek the embedded player.
 * When embedding is not allowed, chapters open the original video on YouTube.
 */
export function VideoPlayer({
  youtubeVideoId,
  title,
  thumbnailUrl,
  embedAllowed,
  initialStart,
  chapters,
}: {
  youtubeVideoId: string;
  title: string;
  thumbnailUrl: string;
  embedAllowed: boolean;
  initialStart: number;
  chapters: ChapterData[];
}) {
  const [start, setStart] = useState(initialStart);
  const [autoplay, setAutoplay] = useState(false);
  const playerRef = useRef<HTMLDivElement>(null);
  const watchUrl = youTubeWatchUrl(youtubeVideoId, start);

  function playFrom(event: MouseEvent<HTMLAnchorElement>, seconds: number) {
    // Let modified clicks (new tab, etc.) behave like normal links.
    if (event.metaKey || event.ctrlKey || event.shiftKey || event.altKey || event.button !== 0) return;
    event.preventDefault();
    setStart(seconds);
    setAutoplay(true);
    const url = new URL(window.location.href);
    url.searchParams.set("t", String(seconds));
    url.hash = "player";
    window.history.replaceState(window.history.state, "", url);
    playerRef.current?.scrollIntoView({ behavior: "smooth", block: "start" });
    playerRef.current?.focus({ preventScroll: true });
  }

  return (
    <div className="space-y-6">
      <div
        id="player"
        ref={playerRef}
        tabIndex={-1}
        className="scroll-mt-24 overflow-hidden rounded-lg border border-white/8 bg-black"
      >
        {embedAllowed ? (
          <div className="relative aspect-video">
            <iframe
              // Changing the key reloads the player at the chosen timestamp.
              key={`${start}-${autoplay}`}
              src={youTubeEmbedUrl(youtubeVideoId, start, { autoplay })}
              title={`YouTube video player: ${title}`}
              allow="accelerometer; autoplay; clipboard-write; encrypted-media; gyroscope; picture-in-picture; web-share"
              referrerPolicy="strict-origin-when-cross-origin"
              allowFullScreen
              loading="lazy"
              className="absolute inset-0 size-full"
            />
          </div>
        ) : (
          <div className="relative aspect-video">
            <Image src={thumbnailUrl} alt="" fill unoptimized className="object-cover opacity-40" />
            <div className="absolute inset-0 flex flex-col items-center justify-center gap-3 p-6 text-center">
              <p className="text-sm">This video can only be played on YouTube.</p>
              <a
                href={watchUrl}
                {...externalLinkProps}
                className="rounded-md bg-accent px-4 py-2 text-sm font-medium text-black hover:brightness-110"
              >
                Watch on YouTube
                <span className="sr-only"> (opens in a new tab)</span>
              </a>
            </div>
          </div>
        )}
      </div>

      <p className="text-sm text-muted">
        Video not playing?{" "}
        <a href={watchUrl} {...externalLinkProps} className="text-accent underline underline-offset-4">
          Watch it on YouTube
          <span className="sr-only"> (opens in a new tab)</span>
        </a>
        .
      </p>

      <section aria-labelledby="chapters-heading">
        <h2 id="chapters-heading" className="mb-3 text-lg font-semibold tracking-tight">
          Chapters
        </h2>
        {chapters.length === 0 ? (
          <p className="text-sm text-muted">No chapters have been added for this tutorial yet.</p>
        ) : (
          <ol className="divide-y divide-white/8 rounded-lg border border-white/8">
            {chapters.map((chapter) => {
              const time = formatTimestamp(chapter.startSeconds);
              const current = embedAllowed && start === chapter.startSeconds && autoplay;
              return (
                <li key={chapter.id} className="flex items-start gap-3 p-3">
                  {embedAllowed ? (
                    <a
                      href={`?t=${chapter.startSeconds}#player`}
                      onClick={(e) => playFrom(e, chapter.startSeconds)}
                      aria-current={current ? "true" : undefined}
                      className={`shrink-0 rounded px-2 py-0.5 font-mono text-sm tabular-nums ${
                        current ? "bg-accent text-black" : "bg-white/8 text-accent hover:bg-white/15"
                      }`}
                    >
                      <span className="sr-only">Play from </span>
                      {time}
                    </a>
                  ) : (
                    <a
                      href={youTubeWatchUrl(youtubeVideoId, chapter.startSeconds)}
                      {...externalLinkProps}
                      className="shrink-0 rounded bg-white/8 px-2 py-0.5 font-mono text-sm text-accent tabular-nums hover:bg-white/15"
                    >
                      <span className="sr-only">Open on YouTube at </span>
                      {time}
                    </a>
                  )}
                  <div className="min-w-0 flex-1">
                    <p className="text-sm font-medium">{chapter.title}</p>
                    {chapter.description ? (
                      <p className="mt-0.5 text-sm text-muted">{chapter.description}</p>
                    ) : null}
                  </div>
                  {embedAllowed ? (
                    <a
                      href={youTubeWatchUrl(youtubeVideoId, chapter.startSeconds)}
                      {...externalLinkProps}
                      className="shrink-0 text-xs text-muted underline-offset-4 hover:text-foreground hover:underline"
                    >
                      YouTube
                      <span className="sr-only">
                        : open “{chapter.title}” at {time} in a new tab
                      </span>
                    </a>
                  ) : null}
                </li>
              );
            })}
          </ol>
        )}
      </section>
    </div>
  );
}
