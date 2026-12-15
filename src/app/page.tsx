import { Suspense } from "react";
import { CategoryGrid, CategoryGridSkeleton } from "@/components/category-grid";
import { SearchBox } from "@/components/search-box";
import { EmptyState, SectionHeading, TextLink } from "@/components/ui";
import { VideoGrid, VideoGridSkeleton } from "@/components/video-card";
import { listCategories, listFeaturedVideos, listRecentVideos } from "@/server/catalog";

export default function DiscoverPage() {
  return (
    <div className="mx-auto w-full max-w-7xl space-y-12 px-4 py-8 sm:px-6 sm:py-10">
      <section aria-labelledby="intro-heading" className="max-w-3xl space-y-4">
        <h1 id="intro-heading" className="text-2xl font-semibold tracking-tight sm:text-3xl">
          Find the technique, not just the video.
        </h1>
        <p className="text-muted">
          Hand-picked Tech House production tutorials, organised by sound and technique: rolling
          basslines, clicks and metallic percussion, FM hits, groove, arrangement and mixdown.
        </p>
        <SearchBox id="discover-search" size="lg" />
      </section>

      <Suspense fallback={null}>
        <FeaturedSection />
      </Suspense>

      <section aria-labelledby="categories-heading">
        <SectionHeading
          id="categories-heading"
          action={<TextLink href="/browse">Browse all tutorials</TextLink>}
        >
          Production categories
        </SectionHeading>
        <Suspense fallback={<CategoryGridSkeleton />}>
          <CategoriesSection />
        </Suspense>
      </section>

      <section aria-labelledby="recent-heading">
        <SectionHeading id="recent-heading" action={<TextLink href="/browse">View all</TextLink>}>
          Recently added
        </SectionHeading>
        <Suspense fallback={<VideoGridSkeleton count={4} />}>
          <RecentSection />
        </Suspense>
      </section>
    </div>
  );
}

/** Editor-selected tutorials. Rendered only when editors have featured something. */
async function FeaturedSection() {
  const videos = await listFeaturedVideos(4);
  if (videos.length === 0) return null;
  return (
    <section aria-labelledby="featured-heading">
      <SectionHeading id="featured-heading">Editor’s picks</SectionHeading>
      <VideoGrid videos={videos} label="Editor’s picks" />
    </section>
  );
}

async function CategoriesSection() {
  const categories = await listCategories();
  if (categories.length === 0) {
    return <EmptyState title="No categories are available yet." />;
  }
  return <CategoryGrid categories={categories} />;
}

async function RecentSection() {
  const videos = await listRecentVideos(8);
  if (videos.length === 0) {
    return (
      <EmptyState title="No tutorials have been published yet.">
        The library is being curated. Check back soon.
      </EmptyState>
    );
  }
  return <VideoGrid videos={videos} label="Recently added tutorials" />;
}
