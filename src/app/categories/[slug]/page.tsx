import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { Suspense } from "react";
import { BrowseView, BrowseViewSkeleton } from "@/components/browse/browse-view";
import { parseBrowseFilters } from "@/lib/search/filters";
import { SLUG_PATTERN } from "@/lib/slug";
import { getCategoryBySlug } from "@/server/catalog";

export async function generateMetadata({
  params,
}: PageProps<"/categories/[slug]">): Promise<Metadata> {
  const { slug } = await params;
  const category = SLUG_PATTERN.test(slug) ? await getCategoryBySlug(slug) : null;
  if (!category) return { title: "Category not found" };
  return { title: category.name, description: category.description };
}

export default function CategoryPage({ params, searchParams }: PageProps<"/categories/[slug]">) {
  return (
    <div className="mx-auto w-full max-w-7xl px-4 py-8 sm:px-6">
      <Suspense fallback={<BrowseViewSkeleton />}>
        <CategoryContent params={params} searchParams={searchParams} />
      </Suspense>
    </div>
  );
}

async function CategoryContent({ params, searchParams }: PageProps<"/categories/[slug]">) {
  const { slug } = await params;
  const category = SLUG_PATTERN.test(slug) ? await getCategoryBySlug(slug) : null;
  if (!category) notFound();

  const filters = parseBrowseFilters(await searchParams, { category: category.slug });

  return (
    <div className="space-y-6">
      <header className="max-w-3xl space-y-1">
        <p className="font-mono text-xs tracking-wider text-accent uppercase">Category</p>
        <h1 className="text-2xl font-semibold tracking-tight">{category.name}</h1>
        <p className="text-sm leading-relaxed text-muted">{category.description}</p>
      </header>
      <BrowseView filters={filters} category={category} />
    </div>
  );
}
