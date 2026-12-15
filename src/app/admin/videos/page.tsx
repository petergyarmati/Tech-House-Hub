import type { Metadata } from "next";
import Form from "next/form";
import Link from "next/link";
import { Suspense } from "react";
import { StatusBadge } from "@/components/admin/status-badge";
import { inputClass } from "@/components/forms";
import { VIDEO_STATUSES, VIDEO_STATUS_LABELS, type VideoStatus } from "@/lib/taxonomy/controlled-values";
import { ADMIN_LIST_LIMIT, listAdminVideos } from "@/server/admin/videos";
import { requireEditor } from "@/server/auth/session";
import { getDb } from "@/server/db";

export const metadata: Metadata = { title: "Videos" };

const dateFormat = new Intl.DateTimeFormat("en-GB", { dateStyle: "medium", timeZone: "UTC" });

export default function AdminVideosPage({ searchParams }: PageProps<"/admin/videos">) {
  return (
    <Suspense fallback={<p className="text-sm text-muted">Loading…</p>}>
      <VideoList searchParams={searchParams} />
    </Suspense>
  );
}

async function VideoList({ searchParams }: Pick<PageProps<"/admin/videos">, "searchParams">) {
  await requireEditor("/admin/videos");
  const params = await searchParams;
  const rawStatus = typeof params.status === "string" ? params.status : "";
  const status = (VIDEO_STATUSES as readonly string[]).includes(rawStatus) ? (rawStatus as VideoStatus) : null;
  const q = typeof params.q === "string" ? params.q.slice(0, 100) : "";
  const rows = await listAdminVideos(getDb(), { status, q });

  const tabHref = (s: VideoStatus | null) => {
    const sp = new URLSearchParams();
    if (s) sp.set("status", s);
    if (q) sp.set("q", q);
    const qs = sp.toString();
    return qs ? `/admin/videos?${qs}` : "/admin/videos";
  };

  return (
    <div className="space-y-5">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <h1 className="text-2xl font-semibold tracking-tight">Videos</h1>
        <Link
          href="/admin/videos/new"
          className="rounded-md bg-accent px-3 py-1.5 text-sm font-medium text-black hover:brightness-110"
        >
          Add video
        </Link>
      </div>

      <nav aria-label="Filter by status">
        <ul className="flex flex-wrap gap-2">
          {[null, ...VIDEO_STATUSES].map((s) => (
            <li key={s ?? "all"}>
              <Link
                href={tabHref(s)}
                aria-current={status === s ? "page" : undefined}
                className={`inline-block rounded-full border px-3 py-1 text-sm ${
                  status === s ? "border-accent bg-accent text-black" : "border-white/15 text-muted hover:text-foreground"
                }`}
              >
                {s ? VIDEO_STATUS_LABELS[s] : "All"}
              </Link>
            </li>
          ))}
        </ul>
      </nav>

      <Form action="/admin/videos" className="flex max-w-md gap-2" role="search">
        {status ? <input type="hidden" name="status" value={status} /> : null}
        <label htmlFor="admin-video-q" className="sr-only">
          Search by title, channel or YouTube ID
        </label>
        <input
          id="admin-video-q"
          name="q"
          type="search"
          defaultValue={q}
          placeholder="Title, channel or YouTube ID"
          className={inputClass}
        />
        <button type="submit" className="rounded-md border border-white/15 px-3 text-sm hover:border-white/30">
          Search
        </button>
      </Form>

      {rows.length === 0 ? (
        <p className="rounded-lg border border-dashed border-white/15 p-8 text-center text-sm text-muted">
          No videos match. <Link href="/admin/videos/new" className="text-accent underline">Add one</Link>.
        </p>
      ) : (
        <div className="overflow-x-auto rounded-lg border border-white/8">
          <table className="w-full text-left text-sm">
            <caption className="sr-only">Videos, most recently updated first</caption>
            <thead className="bg-surface text-xs text-muted">
              <tr>
                <th scope="col" className="p-3 font-medium">Title</th>
                <th scope="col" className="p-3 font-medium">Channel</th>
                <th scope="col" className="p-3 font-medium">Status</th>
                <th scope="col" className="p-3 font-medium">Categories</th>
                <th scope="col" className="p-3 font-medium">Chapters</th>
                <th scope="col" className="p-3 font-medium">Updated</th>
                <th scope="col" className="p-3 font-medium">Reviewed</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-white/8">
              {rows.map((row) => (
                <tr key={row.id}>
                  <td className="p-3">
                    <Link href={`/admin/videos/${row.id}`} className="font-medium hover:underline">
                      {row.title}
                    </Link>
                    {row.isFeatured ? <span className="ml-2 text-xs text-accent">Featured</span> : null}
                  </td>
                  <td className="p-3 text-muted">{row.channelName}</td>
                  <td className="p-3"><StatusBadge status={row.status} /></td>
                  <td className="p-3 tabular-nums">{row.categoryCount}</td>
                  <td className="p-3 tabular-nums">{row.chapterCount}</td>
                  <td className="p-3 whitespace-nowrap text-muted">{dateFormat.format(row.updatedAt)}</td>
                  <td className="p-3 whitespace-nowrap text-muted">
                    {row.lastReviewedAt ? dateFormat.format(row.lastReviewedAt) : "Never"}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
      {rows.length === ADMIN_LIST_LIMIT ? (
        <p className="text-xs text-muted">Showing the {ADMIN_LIST_LIMIT} most recently updated. Narrow with search.</p>
      ) : null}
    </div>
  );
}
