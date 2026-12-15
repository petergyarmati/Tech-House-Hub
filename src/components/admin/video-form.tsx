"use client";

import Image from "next/image";
import { useActionState, useMemo, useRef, useState, type KeyboardEvent, type ReactNode } from "react";
import { saveVideoAction } from "@/app/admin/actions";
import { Field, FormMessage, inputClass, SubmitButton } from "@/components/forms";
import { IDLE } from "@/lib/form-state";
import { slugify } from "@/lib/slug";
import {
  DIFFICULTIES,
  DIFFICULTY_LABELS,
  LANGUAGE_LABELS,
  LANGUAGES,
  RESOURCE_TYPE_LABELS,
  RESOURCE_TYPES,
  VIDEO_STATUS_LABELS,
  VIDEO_STATUSES,
  VIDEO_TYPE_LABELS,
  VIDEO_TYPES,
  type ResourceType,
  type VideoStatus,
} from "@/lib/taxonomy/controlled-values";
import { formatTimestamp, parseTimestamp } from "@/lib/time";
import { parseYouTubeVideoId, youTubeThumbnailUrl } from "@/lib/youtube";
import type { VideoFormOptions } from "@/server/admin/taxonomy";
import type { VideoForEdit } from "@/server/admin/videos";

interface ChapterRow {
  key: number;
  title: string;
  startSeconds: string;
  endSeconds: string;
  description: string;
}

interface ResourceRow {
  key: number;
  type: ResourceType;
  url: string;
  label: string;
}

interface Values {
  youtube: string;
  title: string;
  channelId: string;
  thumbnailUrl: string;
  editorialSummary: string;
  durationSeconds: string;
  publishedAt: string;
  language: string;
  difficulty: string;
  videoType: string;
  status: VideoStatus;
  embedAllowed: boolean;
  isFeatured: boolean;
  categoryIds: string[];
  primaryCategoryId: string;
  tagIds: string[];
  newTagNames: string[];
  dawIds: string[];
  pluginIds: string[];
  chapters: ChapterRow[];
  resources: ResourceRow[];
}

let rowKey = 0;
const nextKey = () => ++rowKey;

function initialValues(video: VideoForEdit | null): Values {
  return {
    youtube: video ? `https://www.youtube.com/watch?v=${video.youtubeVideoId}` : "",
    title: video?.title ?? "",
    channelId: video?.channelId ?? "",
    thumbnailUrl: video?.thumbnailUrl ?? "",
    editorialSummary: video?.editorialSummary ?? "",
    durationSeconds: video?.durationSeconds != null ? formatTimestamp(video.durationSeconds) : "",
    publishedAt: video?.publishedAt ?? "",
    language: video?.language ?? "",
    difficulty: video?.difficulty ?? "",
    videoType: video?.videoType ?? "",
    status: video?.status ?? "draft",
    embedAllowed: video?.embedAllowed ?? true,
    isFeatured: video?.isFeatured ?? false,
    categoryIds: video?.categoryIds ?? [],
    primaryCategoryId: video?.primaryCategoryId ?? "",
    tagIds: video?.tagIds ?? [],
    newTagNames: [],
    dawIds: video?.dawIds ?? [],
    pluginIds: video?.pluginIds ?? [],
    chapters: (video?.chapters ?? []).map((c) => ({
      key: nextKey(),
      title: c.title,
      startSeconds: formatTimestamp(c.startSeconds),
      endSeconds: c.endSeconds != null ? formatTimestamp(c.endSeconds) : "",
      description: c.description ?? "",
    })),
    resources: (video?.resources ?? []).map((r) => ({
      key: nextKey(),
      type: r.type as ResourceType,
      url: r.url ?? "",
      label: r.label ?? "",
    })),
  };
}

/** Shapes form state into the payload `videoInputSchema` expects. Empty strings mean "unknown". */
function toPayload(v: Values) {
  const orNull = (s: string) => (s.trim() === "" ? null : s);
  return {
    youtube: v.youtube,
    title: v.title,
    channelId: v.channelId,
    thumbnailUrl: v.thumbnailUrl,
    editorialSummary: v.editorialSummary,
    durationSeconds: v.durationSeconds,
    publishedAt: v.publishedAt,
    language: orNull(v.language),
    difficulty: orNull(v.difficulty),
    videoType: orNull(v.videoType),
    status: v.status,
    embedAllowed: v.embedAllowed,
    isFeatured: v.isFeatured,
    categoryIds: v.categoryIds,
    primaryCategoryId: orNull(v.primaryCategoryId),
    tagIds: v.tagIds,
    newTagNames: v.newTagNames,
    dawIds: v.dawIds,
    pluginIds: v.pluginIds,
    chapters: v.chapters.map(({ title, startSeconds, endSeconds, description }) => ({
      title,
      startSeconds,
      endSeconds,
      description,
    })),
    resources: v.resources.map(({ type, url, label }) => ({ type, url, label })),
  };
}

function toggle(list: string[], id: string, on: boolean) {
  return on ? [...new Set([...list, id])] : list.filter((x) => x !== id);
}

function Section({ title, children, description }: { title: string; children: ReactNode; description?: string }) {
  return (
    <fieldset className="space-y-4 rounded-lg border border-white/8 bg-surface p-4 sm:p-5">
      <legend className="px-1 text-sm font-semibold">{title}</legend>
      {description ? <p className="-mt-2 text-xs text-muted">{description}</p> : null}
      {children}
    </fieldset>
  );
}

function CheckboxGroup({
  legend,
  options,
  selected,
  onChange,
  error,
}: {
  legend: string;
  options: { id: string; name: string; note?: string }[];
  selected: string[];
  onChange: (next: string[]) => void;
  error?: string;
}) {
  return (
    <fieldset>
      <legend className="mb-2 text-sm font-medium">{legend}</legend>
      {options.length === 0 ? <p className="text-xs text-muted">None defined yet.</p> : null}
      <ul className="grid grid-cols-1 gap-1 sm:grid-cols-2 lg:grid-cols-3">
        {options.map((o) => (
          <li key={o.id}>
            <label className="flex items-center gap-2 text-sm">
              <input
                type="checkbox"
                checked={selected.includes(o.id)}
                onChange={(e) => onChange(toggle(selected, o.id, e.target.checked))}
                className="size-4 accent-[var(--accent)]"
              />
              {o.name}
              {o.note ? <span className="text-xs text-muted">({o.note})</span> : null}
            </label>
          </li>
        ))}
      </ul>
      {error ? <p className="mt-1 text-xs text-red-300">{error}</p> : null}
    </fieldset>
  );
}

export function VideoForm({ video, options }: { video: VideoForEdit | null; options: VideoFormOptions }) {
  const [state, formAction] = useActionState(saveVideoAction, IDLE);
  const [values, setValues] = useState(() => initialValues(video));
  const [tagFilter, setTagFilter] = useState("");
  const [newTag, setNewTag] = useState("");
  const newTagRef = useRef<HTMLInputElement>(null);
  const errors = state.status === "error" ? state.fieldErrors : {};

  const set = <K extends keyof Values>(key: K, value: Values[K]) =>
    setValues((v) => ({ ...v, [key]: value }));

  const parsedId = parseYouTubeVideoId(values.youtube);
  const durationSeconds = parseTimestamp(values.durationSeconds);

  const visibleTags = useMemo(() => {
    const f = tagFilter.trim().toLowerCase();
    return f ? options.tags.filter((t) => t.name.toLowerCase().includes(f)) : options.tags;
  }, [options.tags, tagFilter]);

  function addTag() {
    const name = newTag.trim().replace(/\s+/g, " ");
    const slug = slugify(name);
    if (!slug) return;
    const existing = options.tags.find((t) => slugify(t.name) === slug);
    if (existing) {
      set("tagIds", toggle(values.tagIds, existing.id, true));
    } else if (!values.newTagNames.some((n) => slugify(n) === slug)) {
      set("newTagNames", [...values.newTagNames, name]);
    }
    setNewTag("");
    newTagRef.current?.focus();
  }

  function onNewTagKey(event: KeyboardEvent<HTMLInputElement>) {
    if (event.key === "Enter") {
      event.preventDefault();
      addTag();
    }
  }

  function updateChapter(key: number, patch: Partial<ChapterRow>) {
    set("chapters", values.chapters.map((c) => (c.key === key ? { ...c, ...patch } : c)));
  }

  function moveChapter(index: number, delta: -1 | 1) {
    const list = [...values.chapters];
    const target = index + delta;
    if (target < 0 || target >= list.length) return;
    [list[index], list[target]] = [list[target]!, list[index]!];
    set("chapters", list);
  }

  function sortChaptersByTime() {
    set(
      "chapters",
      [...values.chapters].sort(
        (a, b) => (parseTimestamp(a.startSeconds) ?? Infinity) - (parseTimestamp(b.startSeconds) ?? Infinity),
      ),
    );
  }

  const selectedCategories = options.categories.filter((c) => values.categoryIds.includes(c.id));

  return (
    <form action={formAction} className="space-y-6">
      {video ? <input type="hidden" name="videoId" value={video.id} /> : null}
      <input type="hidden" name="payload" value={JSON.stringify(toPayload(values))} />

      <Section title="Source">
        <div className="grid gap-4 lg:grid-cols-[1fr_14rem]">
          <div className="space-y-4">
            <Field
              label="YouTube URL or video ID"
              error={errors.youtube}
              hint={parsedId ? `Video ID: ${parsedId}` : "Paste the original video link."}
            >
              {(p) => (
                <input {...p} value={values.youtube} onChange={(e) => set("youtube", e.target.value)} required className={inputClass} />
              )}
            </Field>
            <Field label="Title" error={errors.title}>
              {(p) => (
                <input {...p} value={values.title} maxLength={200} onChange={(e) => set("title", e.target.value)} required className={inputClass} />
              )}
            </Field>
            <Field label="Channel / creator" error={errors.channelId} hint="Missing? Add it under Channels first.">
              {(p) => (
                <select {...p} value={values.channelId} onChange={(e) => set("channelId", e.target.value)} required className={inputClass}>
                  <option value="">Select a channel…</option>
                  {options.channels.map((c) => (
                    <option key={c.id} value={c.id}>
                      {c.name}
                    </option>
                  ))}
                </select>
              )}
            </Field>
          </div>
          <div className="space-y-2">
            <p className="text-sm font-medium">Preview</p>
            <div className="relative aspect-video overflow-hidden rounded-md border border-white/10 bg-black">
              {parsedId ? (
                <Image src={values.thumbnailUrl || youTubeThumbnailUrl(parsedId)} alt="" fill unoptimized className="object-cover" />
              ) : (
                <span className="absolute inset-0 grid place-items-center text-xs text-muted">No valid video yet</span>
              )}
            </div>
            {parsedId ? (
              <a
                href={`https://www.youtube.com/watch?v=${parsedId}`}
                target="_blank"
                rel="noopener noreferrer"
                className="text-xs text-accent underline underline-offset-4"
              >
                Check on YouTube<span className="sr-only"> (opens in a new tab)</span>
              </a>
            ) : null}
          </div>
        </div>
        <Field label="Custom thumbnail URL (optional)" error={errors.thumbnailUrl} hint="Leave empty to use YouTube's own thumbnail.">
          {(p) => (
            <input {...p} type="url" value={values.thumbnailUrl} onChange={(e) => set("thumbnailUrl", e.target.value)} className={inputClass} />
          )}
        </Field>
      </Section>

      <Section title="Editorial">
        <Field
          label="Editorial summary"
          error={errors.editorialSummary}
          hint="In your own words: what will a producer learn, and why is it in the library? Do not copy the YouTube description."
        >
          {(p) => (
            <textarea
              {...p}
              rows={4}
              maxLength={2000}
              value={values.editorialSummary}
              onChange={(e) => set("editorialSummary", e.target.value)}
              className={inputClass}
            />
          )}
        </Field>
        <div className="grid gap-4 sm:grid-cols-3">
          <Field label="Status" error={errors.status} hint="Only published videos are public.">
            {(p) => (
              <select {...p} value={values.status} onChange={(e) => set("status", e.target.value as VideoStatus)} className={inputClass}>
                {VIDEO_STATUSES.map((s) => (
                  <option key={s} value={s}>
                    {VIDEO_STATUS_LABELS[s]}
                  </option>
                ))}
              </select>
            )}
          </Field>
          <label className="flex items-center gap-2 self-end pb-2 text-sm">
            <input type="checkbox" checked={values.isFeatured} onChange={(e) => set("isFeatured", e.target.checked)} className="size-4 accent-[var(--accent)]" />
            Feature on Discover
          </label>
          <label className="flex items-center gap-2 self-end pb-2 text-sm">
            <input type="checkbox" checked={values.embedAllowed} onChange={(e) => set("embedAllowed", e.target.checked)} className="size-4 accent-[var(--accent)]" />
            Embedding allowed
          </label>
        </div>
      </Section>

      <Section title="Metadata" description="Leave anything you have not verified empty; it is shown as “Not specified”.">
        <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-5">
          <Field
            label="Duration"
            error={errors.durationSeconds}
            hint={durationSeconds !== null && values.durationSeconds ? `${durationSeconds} seconds` : "e.g. 14:30 or 1:02:03"}
          >
            {(p) => <input {...p} value={values.durationSeconds} onChange={(e) => set("durationSeconds", e.target.value)} className={inputClass} />}
          </Field>
          <Field label="Published on YouTube" error={errors.publishedAt}>
            {(p) => <input {...p} type="date" value={values.publishedAt} onChange={(e) => set("publishedAt", e.target.value)} className={inputClass} />}
          </Field>
          <Field label="Language" error={errors.language}>
            {(p) => (
              <select {...p} value={values.language} onChange={(e) => set("language", e.target.value)} className={inputClass}>
                <option value="">Not specified</option>
                {LANGUAGES.map((l) => (
                  <option key={l} value={l}>
                    {LANGUAGE_LABELS[l]}
                  </option>
                ))}
              </select>
            )}
          </Field>
          <Field label="Difficulty" error={errors.difficulty}>
            {(p) => (
              <select {...p} value={values.difficulty} onChange={(e) => set("difficulty", e.target.value)} className={inputClass}>
                <option value="">Not specified</option>
                {DIFFICULTIES.map((d) => (
                  <option key={d} value={d}>
                    {DIFFICULTY_LABELS[d]}
                  </option>
                ))}
              </select>
            )}
          </Field>
          <Field label="Video type" error={errors.videoType}>
            {(p) => (
              <select {...p} value={values.videoType} onChange={(e) => set("videoType", e.target.value)} className={inputClass}>
                <option value="">Not specified</option>
                {VIDEO_TYPES.map((t) => (
                  <option key={t} value={t}>
                    {VIDEO_TYPE_LABELS[t]}
                  </option>
                ))}
              </select>
            )}
          </Field>
        </div>
      </Section>

      <Section title="Categories and techniques">
        <CheckboxGroup
          legend="Categories (broad subject)"
          options={options.categories.map((c) => ({ id: c.id, name: c.name, note: c.isActive ? undefined : "hidden" }))}
          selected={values.categoryIds}
          onChange={(next) =>
            setValues((v) => ({
              ...v,
              categoryIds: next,
              primaryCategoryId: next.includes(v.primaryCategoryId) ? v.primaryCategoryId : (next[0] ?? ""),
            }))
          }
          error={errors.categoryIds}
        />
        {selectedCategories.length > 1 ? (
          <Field label="Primary category (shown on cards)" error={errors.primaryCategoryId}>
            {(p) => (
              <select {...p} value={values.primaryCategoryId} onChange={(e) => set("primaryCategoryId", e.target.value)} className={`${inputClass} max-w-xs`}>
                {selectedCategories.map((c) => (
                  <option key={c.id} value={c.id}>
                    {c.name}
                  </option>
                ))}
              </select>
            )}
          </Field>
        ) : null}

        <fieldset className="space-y-2">
          <legend className="mb-1 text-sm font-medium">Tags (specific techniques, usually 2–5)</legend>
          <div className="flex flex-wrap gap-2">
            <label htmlFor="new-tag" className="sr-only">
              New tag
            </label>
            <input
              id="new-tag"
              ref={newTagRef}
              value={newTag}
              onChange={(e) => setNewTag(e.target.value)}
              onKeyDown={onNewTagKey}
              placeholder="Add a tag, e.g. Ghost notes"
              maxLength={60}
              className={`${inputClass} max-w-xs`}
            />
            <button type="button" onClick={addTag} className="rounded-md border border-white/15 px-3 text-sm hover:border-white/30">
              Add tag
            </button>
          </div>
          {values.newTagNames.length ? (
            <ul className="flex flex-wrap gap-2" aria-label="New tags to create">
              {values.newTagNames.map((name) => (
                <li key={name}>
                  <button
                    type="button"
                    onClick={() => set("newTagNames", values.newTagNames.filter((n) => n !== name))}
                    className="rounded-full border border-accent/40 px-2.5 py-0.5 text-xs"
                  >
                    {name} (new) <span aria-hidden="true">×</span>
                    <span className="sr-only">: remove</span>
                  </button>
                </li>
              ))}
            </ul>
          ) : null}
          {errors.newTagNames ? <p className="text-xs text-red-300">{errors.newTagNames}</p> : null}
          {options.tags.length > 12 ? (
            <div>
              <label htmlFor="tag-filter" className="sr-only">
                Filter existing tags
              </label>
              <input
                id="tag-filter"
                type="search"
                value={tagFilter}
                onChange={(e) => setTagFilter(e.target.value)}
                placeholder="Filter existing tags"
                className={`${inputClass} max-w-xs`}
              />
            </div>
          ) : null}
          <div className="max-h-48 overflow-y-auto">
            <CheckboxGroup
              legend="Existing tags"
              options={visibleTags}
              selected={values.tagIds}
              onChange={(next) => set("tagIds", next)}
              error={errors.tagIds}
            />
          </div>
        </fieldset>

        <div className="grid gap-4 lg:grid-cols-2">
          <CheckboxGroup legend="DAWs" options={options.daws} selected={values.dawIds} onChange={(n) => set("dawIds", n)} error={errors.dawIds} />
          <CheckboxGroup
            legend="Plugins / instruments"
            options={options.plugins}
            selected={values.pluginIds}
            onChange={(n) => set("pluginIds", n)}
            error={errors.pluginIds}
          />
        </div>
      </Section>

      <Section title="Chapters" description="Manually verified timestamps. Order is kept as shown.">
        {values.chapters.length === 0 ? <p className="text-sm text-muted">No chapters yet.</p> : null}
        <ol className="space-y-3">
          {values.chapters.map((chapter, index) => {
            const prefix = `chapters.${index}`;
            return (
              <li key={chapter.key} className="rounded-md border border-white/10 p-3">
                <div className="grid gap-3 sm:grid-cols-[6rem_6rem_1fr]">
                  <Field label={`Start (${index + 1})`} error={errors[`${prefix}.startSeconds`]}>
                    {(p) => (
                      <input {...p} value={chapter.startSeconds} placeholder="4:25" onChange={(e) => updateChapter(chapter.key, { startSeconds: e.target.value })} className={inputClass} />
                    )}
                  </Field>
                  <Field label="End" error={errors[`${prefix}.endSeconds`]}>
                    {(p) => (
                      <input {...p} value={chapter.endSeconds} placeholder="optional" onChange={(e) => updateChapter(chapter.key, { endSeconds: e.target.value })} className={inputClass} />
                    )}
                  </Field>
                  <Field label="Chapter title" error={errors[`${prefix}.title`]}>
                    {(p) => (
                      <input {...p} value={chapter.title} maxLength={200} onChange={(e) => updateChapter(chapter.key, { title: e.target.value })} className={inputClass} />
                    )}
                  </Field>
                </div>
                <div className="mt-3">
                  <Field label="Description (optional)" error={errors[`${prefix}.description`]}>
                    {(p) => (
                      <input {...p} value={chapter.description} maxLength={1000} onChange={(e) => updateChapter(chapter.key, { description: e.target.value })} className={inputClass} />
                    )}
                  </Field>
                </div>
                <div className="mt-3 flex gap-2 text-xs">
                  <button type="button" onClick={() => moveChapter(index, -1)} disabled={index === 0} className="rounded border border-white/15 px-2 py-1 disabled:opacity-40">
                    Move up<span className="sr-only"> chapter {index + 1}</span>
                  </button>
                  <button
                    type="button"
                    onClick={() => moveChapter(index, 1)}
                    disabled={index === values.chapters.length - 1}
                    className="rounded border border-white/15 px-2 py-1 disabled:opacity-40"
                  >
                    Move down<span className="sr-only"> chapter {index + 1}</span>
                  </button>
                  <button
                    type="button"
                    onClick={() => set("chapters", values.chapters.filter((c) => c.key !== chapter.key))}
                    className="rounded border border-red-400/40 px-2 py-1 text-red-300"
                  >
                    Remove<span className="sr-only"> chapter {index + 1}</span>
                  </button>
                </div>
              </li>
            );
          })}
        </ol>
        <div className="flex flex-wrap gap-2">
          <button
            type="button"
            onClick={() => set("chapters", [...values.chapters, { key: nextKey(), title: "", startSeconds: "", endSeconds: "", description: "" }])}
            className="rounded-md border border-white/15 px-3 py-1.5 text-sm hover:border-white/30"
          >
            Add chapter
          </button>
          {values.chapters.length > 1 ? (
            <button type="button" onClick={sortChaptersByTime} className="rounded-md border border-white/15 px-3 py-1.5 text-sm hover:border-white/30">
              Sort by start time
            </button>
          ) : null}
        </div>
      </Section>

      <Section title="Creator resources" description="Only link resources the creator explicitly provides (presets, project files, samples).">
        <ul className="space-y-3">
          {values.resources.map((resource, index) => (
            <li key={resource.key} className="grid gap-3 sm:grid-cols-[12rem_1fr_12rem_auto] sm:items-end">
              <Field label="Type" error={errors[`resources.${index}.type`]}>
                {(p) => (
                  <select
                    {...p}
                    value={resource.type}
                    onChange={(e) =>
                      set("resources", values.resources.map((r) => (r.key === resource.key ? { ...r, type: e.target.value as ResourceType } : r)))
                    }
                    className={inputClass}
                  >
                    {RESOURCE_TYPES.map((t) => (
                      <option key={t} value={t}>
                        {RESOURCE_TYPE_LABELS[t]}
                      </option>
                    ))}
                  </select>
                )}
              </Field>
              <Field label="Link (optional)" error={errors[`resources.${index}.url`]}>
                {(p) => (
                  <input
                    {...p}
                    type="url"
                    value={resource.url}
                    placeholder="https://…"
                    onChange={(e) => set("resources", values.resources.map((r) => (r.key === resource.key ? { ...r, url: e.target.value } : r)))}
                    className={inputClass}
                  />
                )}
              </Field>
              <Field label="Label (optional)" error={errors[`resources.${index}.label`]}>
                {(p) => (
                  <input
                    {...p}
                    value={resource.label}
                    maxLength={120}
                    onChange={(e) => set("resources", values.resources.map((r) => (r.key === resource.key ? { ...r, label: e.target.value } : r)))}
                    className={inputClass}
                  />
                )}
              </Field>
              <button
                type="button"
                onClick={() => set("resources", values.resources.filter((r) => r.key !== resource.key))}
                className="rounded border border-red-400/40 px-2 py-2 text-xs text-red-300"
              >
                Remove<span className="sr-only"> resource {index + 1}</span>
              </button>
            </li>
          ))}
        </ul>
        <button
          type="button"
          onClick={() => set("resources", [...values.resources, { key: nextKey(), type: "presets", url: "", label: "" }])}
          className="rounded-md border border-white/15 px-3 py-1.5 text-sm hover:border-white/30"
        >
          Add resource
        </button>
      </Section>

      <div className="sticky bottom-0 -mx-4 space-y-3 border-t border-white/8 bg-background/95 px-4 py-3 backdrop-blur sm:mx-0 sm:px-0">
        <FormMessage state={state} />
        <SubmitButton>{video ? "Save changes" : "Create video"}</SubmitButton>
      </div>
    </form>
  );
}
