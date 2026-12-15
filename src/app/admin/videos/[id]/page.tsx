import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { Suspense } from "react";
import { z } from "zod";
import { StatusBadge } from "@/components/admin/status-badge";
import { StatusPanel } from "@/components/admin/status-panel";
import { VideoForm } from "@/components/admin/video-form";
import { getVideoFormOptions } from "@/server/admin/taxonomy";
import { getVideoForEdit } from "@/server/admin/videos";
import { requireEditor } from "@/server/auth/session";
import { getDb } from "@/server/db";

export const metadata: Metadata = { title: "Edit video" };

const dateTime = new Intl.DateTimeFormat("en-GB", { dateStyle: "medium", timeStyle: "short", timeZone: "UTC" });

export default function EditVideoPage(props: PageProps<"/admin/videos/[id]">) {
  return (
    <Suspense fallback={<p className="text-sm text-muted">Loading…</p>}>
      <EditVideo {...props} />
    </Suspense>
  );
}

async function EditVideo({ params, searchParams }: PageProps<"/admin/videos/[id]">) {
  const { id } = await params;
  await requireEditor(`/admin/videos/${id}`);
  if (!z.uuid().safeParse(id).success) notFound();

  const db = getDb();
  const [video, options, query] = await Promise.all([getVideoForEdit(db, id), getVideoFormOptions(db), searchParams]);
  if (!video) notFound();

  return (
    <div className="space-y-6">
      <div className="space-y-2">
        <Link href="/admin/videos" className="text-sm text-muted hover:text-foreground">
          ← All videos
        </Link>
        <div className="flex flex-wrap items-center gap-3">
          <h1 className="text-2xl font-semibold tracking-tight">{video.title}</h1>
          <StatusBadge status={video.status} />
        </div>
        <p className="text-xs text-muted">
          Added {dateTime.format(video.createdAt)} UTC · Updated {dateTime.format(video.updatedAt)} UTC · Last reviewed{" "}
          {video.lastReviewedAt ? `${dateTime.format(video.lastReviewedAt)} UTC` : "never"}
        </p>
        {video.status === "published" || video.status === "unavailable" ? (
          <Link href={`/videos/${video.youtubeVideoId}`} className="text-sm text-accent underline underline-offset-4">
            View public page
          </Link>
        ) : null}
      </div>

      {query.saved ? (
        <p role="status" className="rounded-md border border-accent/40 bg-accent/10 px-3 py-2 text-sm">
          Saved.
        </p>
      ) : null}

      <section aria-labelledby="status-heading" className="space-y-2 rounded-lg border border-white/8 bg-surface p-4">
        <h2 id="status-heading" className="text-sm font-semibold">
          Editorial status
        </h2>
        <StatusPanel videoId={video.id} status={video.status} />
      </section>

      {/* Remount when the record changes (e.g. after a status change) so the form never saves stale values. */}
      <VideoForm key={video.updatedAt.toISOString()} video={video} options={options} />
    </div>
  );
}
