import type { Metadata } from "next";
import Link from "next/link";
import { Suspense } from "react";
import { RowField, rowInput } from "@/components/admin/row-fields";
import { ActionForm, SubmitButton } from "@/components/forms";
import { CATEGORY_GROUP_LABELS } from "@/lib/taxonomy/categories";
import { listCategoriesAdmin, listLookupAdmin, listTagsAdmin, type LookupKind } from "@/server/admin/taxonomy";
import { requireEditor } from "@/server/auth/session";
import { getDb } from "@/server/db";
import { saveCategoryAction, saveLookupAction, saveTagAction } from "../actions";

export const metadata: Metadata = { title: "Taxonomy" };

export default function TaxonomyPage() {
  return (
    <div className="space-y-6">
      <div className="space-y-1">
        <h1 className="text-2xl font-semibold tracking-tight">Taxonomy</h1>
        <p className="text-sm text-muted">
          Categories are broad subjects; tags are specific techniques. Renaming keeps the URL slug, so links keep working.
        </p>
      </div>
      <nav aria-label="Sections" className="flex flex-wrap gap-3 text-sm">
        {[
          ["#categories", "Categories"],
          ["#tags", "Tags"],
          ["#daws", "DAWs"],
          ["#plugins", "Plugins"],
        ].map(([href, label]) => (
          <Link key={href} href={href!} className="text-accent underline-offset-4 hover:underline">
            {label}
          </Link>
        ))}
      </nav>
      <Suspense fallback={<p className="text-sm text-muted">Loading…</p>}>
        <Taxonomy />
      </Suspense>
    </div>
  );
}

const plural = (n: number) => `${n} video${n === 1 ? "" : "s"}`;

function CategoryFields({
  category,
}: {
  category?: { name: string; description: string; groupKey: string | null; sortOrder: number; isActive: boolean };
}) {
  return (
    <>
      <RowField label="Name" className="min-w-48 flex-1">
        <input name="name" defaultValue={category?.name} required maxLength={80} className={rowInput} />
      </RowField>
      <RowField label="Group" className="w-56">
        <select name="groupKey" defaultValue={category?.groupKey ?? ""} className={rowInput}>
          <option value="">None</option>
          {Object.entries(CATEGORY_GROUP_LABELS).map(([key, label]) => (
            <option key={key} value={key}>
              {label}
            </option>
          ))}
        </select>
      </RowField>
      <RowField label="Order" className="w-24">
        <input name="sortOrder" type="number" min={0} defaultValue={category?.sortOrder ?? 1000} required className={rowInput} />
      </RowField>
      <label className="flex items-center gap-2 pb-2 text-sm">
        <input type="checkbox" name="isActive" defaultChecked={category?.isActive ?? true} className="size-4 accent-[var(--accent)]" />
        Visible
      </label>
      <RowField label="Description" className="basis-full">
        <textarea name="description" defaultValue={category?.description} required minLength={10} maxLength={400} rows={2} className={rowInput} />
      </RowField>
    </>
  );
}

function LookupSection({
  kind,
  title,
  rows,
}: {
  kind: LookupKind;
  title: string;
  rows: { id: string; name: string; slug: string; sortOrder: number; videoCount: number }[];
}) {
  return (
    <section id={`${kind}s`} aria-labelledby={`${kind}-heading`} className="scroll-mt-24 space-y-3">
      <h2 id={`${kind}-heading`} className="text-lg font-semibold">
        {title}
      </h2>
      <ActionForm resetOnSuccess action={saveLookupAction} className="flex flex-wrap items-end gap-3 rounded-lg border border-white/8 bg-surface p-3">
        <input type="hidden" name="kind" value={kind} />
        <RowField label={`New ${title.slice(0, -1).toLowerCase()}`} className="min-w-48 flex-1">
          <input name="name" required maxLength={60} className={rowInput} />
        </RowField>
        <RowField label="Order" className="w-24">
          <input name="sortOrder" type="number" min={0} defaultValue={500} required className={rowInput} />
        </RowField>
        <SubmitButton>Add</SubmitButton>
      </ActionForm>
      <ul className="divide-y divide-white/8 rounded-lg border border-white/8">
        {rows.map((row) => (
          <li key={row.id} className="p-3">
            <ActionForm
              action={saveLookupAction}
              className="flex flex-wrap items-end gap-3"
              confirmDelete={`Delete “${row.name}”? It will be removed from ${plural(row.videoCount)}.`}
            >
              <input type="hidden" name="kind" value={kind} />
              <input type="hidden" name="id" value={row.id} />
              <RowField label="Name" className="min-w-48 flex-1">
                <input name="name" defaultValue={row.name} required maxLength={60} className={rowInput} />
              </RowField>
              <RowField label="Order" className="w-24">
                <input name="sortOrder" type="number" min={0} defaultValue={row.sortOrder} required className={rowInput} />
              </RowField>
              <p className="pb-2 text-xs text-muted">{plural(row.videoCount)}</p>
              <SubmitButton name="intent" value="save">Save</SubmitButton>
              <SubmitButton name="intent" value="delete" variant="danger" pendingLabel="Deleting…">
                Delete
              </SubmitButton>
            </ActionForm>
          </li>
        ))}
      </ul>
    </section>
  );
}

async function Taxonomy() {
  await requireEditor("/admin/taxonomy");
  const db = getDb();
  const [categories, tags, daws, plugins] = await Promise.all([
    listCategoriesAdmin(db),
    listTagsAdmin(db),
    listLookupAdmin(db, "daw"),
    listLookupAdmin(db, "plugin"),
  ]);

  return (
    <div className="space-y-10">
      <section id="categories" aria-labelledby="categories-heading" className="scroll-mt-24 space-y-3">
        <h2 id="categories-heading" className="text-lg font-semibold">
          Categories
        </h2>
        <ul className="space-y-3">
          {categories.map((category) => (
            <li key={category.id} className="rounded-lg border border-white/8 p-4">
              <p className="mb-2 font-mono text-xs text-muted">
                /categories/{category.slug} · {plural(category.videoCount)}
              </p>
              <ActionForm action={saveCategoryAction} className="flex flex-wrap items-end gap-3">
                <input type="hidden" name="id" value={category.id} />
                <CategoryFields category={category} />
                <SubmitButton>Save</SubmitButton>
              </ActionForm>
            </li>
          ))}
        </ul>
        <details className="rounded-lg border border-white/8 bg-surface p-4">
          <summary className="cursor-pointer text-sm font-medium">Add a category</summary>
          <p className="mt-2 text-xs text-muted">Prefer tags for narrow topics; keep categories broad and stable.</p>
          <ActionForm resetOnSuccess action={saveCategoryAction} className="mt-3 flex flex-wrap items-end gap-3">
            <CategoryFields />
            <SubmitButton>Add category</SubmitButton>
          </ActionForm>
        </details>
      </section>

      <section id="tags" aria-labelledby="tags-heading" className="scroll-mt-24 space-y-3">
        <h2 id="tags-heading" className="text-lg font-semibold">
          Tags
        </h2>
        <ActionForm resetOnSuccess action={saveTagAction} className="flex flex-wrap items-end gap-3 rounded-lg border border-white/8 bg-surface p-3">
          <RowField label="New tag" className="min-w-48 flex-1">
            <input name="name" required maxLength={60} className={rowInput} />
          </RowField>
          <RowField label="Description (optional)" className="min-w-64 flex-[2]">
            <input name="description" maxLength={300} className={rowInput} />
          </RowField>
          <SubmitButton>Add</SubmitButton>
        </ActionForm>
        {tags.length === 0 ? (
          <p className="text-sm text-muted">No tags yet. Tags can also be created while editing a video.</p>
        ) : (
          <ul className="divide-y divide-white/8 rounded-lg border border-white/8">
            {tags.map((tag) => (
              <li key={tag.id} className="p-3">
                <ActionForm
                  action={saveTagAction}
                  className="flex flex-wrap items-end gap-3"
                  confirmDelete={`Delete the tag “${tag.name}”? It will be removed from ${plural(tag.videoCount)}.`}
                >
                  <input type="hidden" name="id" value={tag.id} />
                  <RowField label="Name" className="min-w-48 flex-1">
                    <input name="name" defaultValue={tag.name} required maxLength={60} className={rowInput} />
                  </RowField>
                  <RowField label="Description" className="min-w-64 flex-[2]">
                    <input name="description" defaultValue={tag.description ?? ""} maxLength={300} className={rowInput} />
                  </RowField>
                  <p className="pb-2 text-xs text-muted">{plural(tag.videoCount)}</p>
                  <SubmitButton name="intent" value="save">Save</SubmitButton>
                  <SubmitButton name="intent" value="delete" variant="danger" pendingLabel="Deleting…">
                    Delete
                  </SubmitButton>
                </ActionForm>
              </li>
            ))}
          </ul>
        )}
      </section>

      <LookupSection kind="daw" title="DAWs" rows={daws} />
      <LookupSection kind="plugin" title="Plugins" rows={plugins} />
    </div>
  );
}
