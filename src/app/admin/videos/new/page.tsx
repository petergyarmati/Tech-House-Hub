import type { Metadata } from "next";
import { Suspense } from "react";
import { VideoForm } from "@/components/admin/video-form";
import { getVideoFormOptions } from "@/server/admin/taxonomy";
import { requireEditor } from "@/server/auth/session";
import { getDb } from "@/server/db";

export const metadata: Metadata = { title: "Add video" };

export default function NewVideoPage() {
  return (
    <div className="space-y-5">
      <h1 className="text-2xl font-semibold tracking-tight">Add video</h1>
      <Suspense fallback={<p className="text-sm text-muted">Loading…</p>}>
        <NewVideo />
      </Suspense>
    </div>
  );
}

async function NewVideo() {
  await requireEditor("/admin/videos/new");
  const options = await getVideoFormOptions(getDb());
  return <VideoForm video={null} options={options} />;
}
