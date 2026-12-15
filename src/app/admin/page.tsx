import type { Metadata } from "next";
import Link from "next/link";
import { Suspense } from "react";
import { StatusBadge } from "@/components/admin/status-badge";
import { VIDEO_STATUSES, VIDEO_STATUS_LABELS } from "@/lib/taxonomy/controlled-values";
import { countVideosByStatus, listAdminVideos } from "@/server/admin/videos";
import { requireEditor } from "@/server/auth/session";
import { getDb } from "@/server/db";

export const metadata: Metadata = { title: "Dashboard" };

export default function AdminDashboardPage() {
  return (
    <Suspense fallback={<p className="text-sm text-muted">Loading…</p>}>
      <Dashboard />
    </Suspense>
  );
}

async function Dashboard() {
  await requireEditor("/admin");
  const db = getDb();
  const [counts, needsReview] = await Promise.all([
    countVideosByStatus(db),
    listAdminVideos(db, { status: "needs_review" }),
  ]);

  return (
    <div className="space-y-8">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <h1 className="text-2xl font-semibold tracking-tight">Library overview</h1>
        <Link
          href="/admin/videos/new"
          className="rounded-md bg-accent px-3 py-1.5 text-sm font-medium text-black hover:brightness-110"
        >
          Add video
        </Link>
      </div>

      <ul className="grid grid-cols-2 gap-3 sm:grid-cols-3 lg:grid-cols-5">
        {VIDEO_STATUSES.map((status) => (
          <li key={status}>
            <Link
              href={`/admin/videos?status=${status}`}
              className="block rounded-lg border border-white/8 bg-surface p-4 hover:border-white/25"
            >
              <span className="block text-2xl font-semibold tabular-nums">{counts[status]}</span>
              <span className="text-sm text-muted">{VIDEO_STATUS_LABELS[status]}</span>
            </Link>
          </li>
        ))}
      </ul>

      <section aria-labelledby="review-heading" className="space-y-3">
        <h2 id="review-heading" className="text-lg font-semibold">
          Needs review
        </h2>
        {needsReview.length === 0 ? (
          <p className="text-sm text-muted">Nothing is waiting for review.</p>
        ) : (
          <ul className="divide-y divide-white/8 rounded-lg border border-white/8">
            {needsReview.slice(0, 20).map((video) => (
              <li key={video.id} className="flex items-center justify-between gap-3 p-3 text-sm">
                <Link href={`/admin/videos/${video.id}`} className="hover:underline">
                  {video.title}
                </Link>
                <StatusBadge status={video.status} />
              </li>
            ))}
          </ul>
        )}
      </section>
    </div>
  );
}
