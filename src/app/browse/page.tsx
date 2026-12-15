import type { Metadata } from "next";
import { redirect } from "next/navigation";
import { Suspense } from "react";
import { BrowseView, BrowseViewSkeleton } from "@/components/browse/browse-view";
import { browseHref, parseBrowseFilters } from "@/lib/search/filters";

export const metadata: Metadata = {
  title: "Browse tutorials",
  description: "Browse and search curated Tech House production tutorials by technique.",
};

export default function BrowsePage({ searchParams }: PageProps<"/browse">) {
  return (
    <div className="mx-auto w-full max-w-7xl space-y-6 px-4 py-8 sm:px-6">
      <header className="space-y-1">
        <h1 className="text-2xl font-semibold tracking-tight">Browse tutorials</h1>
        <p className="text-sm text-muted">
          Search by sound, technique, creator, DAW or plugin, and combine filters to narrow down.
        </p>
      </header>
      <Suspense fallback={<BrowseViewSkeleton />}>
        <BrowseResults searchParams={searchParams} />
      </Suspense>
    </div>
  );
}

async function BrowseResults({ searchParams }: Pick<PageProps<"/browse">, "searchParams">) {
  const filters = parseBrowseFilters(await searchParams);
  // Categories live in the path; normalise ?category=… links.
  if (filters.category) redirect(browseHref(filters));
  return <BrowseView filters={filters} category={null} />;
}
