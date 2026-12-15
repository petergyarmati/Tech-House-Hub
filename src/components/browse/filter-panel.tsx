"use client";

import Form from "next/form";
import { useId, useState, type FormEvent } from "react";
import type { BrowseFilters, ListFilterKey } from "@/lib/search/filters";
import { FILTER_PARAM } from "@/lib/search/filters";

export interface FilterGroup {
  key: ListFilterKey;
  legend: string;
  options: { value: string; label: string }[];
}

/**
 * Combined filters as a plain GET form: works without JavaScript, and with it
 * re-submits as soon as a checkbox changes. Values within a group are OR-ed;
 * groups are AND-ed.
 */
export function FilterPanel({
  formId,
  action,
  filters,
  groups,
  searchLabel,
}: {
  formId: string;
  action: string;
  filters: BrowseFilters;
  groups: FilterGroup[];
  searchLabel: string;
}) {
  const [open, setOpen] = useState(false);
  const panelId = useId();
  const activeCount = groups.reduce((n, g) => n + filters[g.key].length, 0);

  function handleChange(event: FormEvent<HTMLFormElement>) {
    const target = event.target as HTMLInputElement;
    if (target.type === "checkbox") event.currentTarget.requestSubmit();
  }

  /**
   * Keeps URLs canonical: empty fields (blank search, default sort) are disabled
   * for the moment <Form> reads the form data, so they are left out of the query.
   */
  function handleSubmit(event: FormEvent<HTMLFormElement>) {
    const skipped: (HTMLInputElement | HTMLSelectElement)[] = [];
    for (const element of Array.from(event.currentTarget.elements)) {
      const isTextLike =
        (element instanceof HTMLInputElement && element.type !== "checkbox") ||
        element instanceof HTMLSelectElement;
      if (isTextLike && element.name && element.value === "" && !element.disabled) {
        element.disabled = true;
        skipped.push(element);
      }
    }
    setTimeout(() => skipped.forEach((element) => (element.disabled = false)), 0);
  }

  return (
    <div>
      <button
        type="button"
        aria-expanded={open}
        aria-controls={panelId}
        onClick={() => setOpen((v) => !v)}
        className="mb-3 w-full rounded-md border border-white/15 px-3 py-2 text-left text-sm lg:hidden"
      >
        {open ? "Hide filters" : "Show filters"}
        {activeCount ? ` (${activeCount} active)` : ""}
      </button>

      <Form
        id={formId}
        action={action}
        onChange={handleChange}
        onSubmit={handleSubmit}
        className={`${open ? "block" : "hidden"} space-y-5 lg:block`}
      >
        <div id={panelId} className="space-y-5">
          <div>
            <label htmlFor={`${formId}-q`} className="mb-1.5 block text-sm font-medium">
              {searchLabel}
            </label>
            <input
              id={`${formId}-q`}
              name={FILTER_PARAM.q}
              type="search"
              defaultValue={filters.q}
              maxLength={100}
              placeholder="Technique, plugin, creator…"
              className="h-9 w-full rounded-md border border-white/15 bg-surface px-3 text-sm placeholder:text-muted/70"
            />
          </div>

          {filters.tag ? <input type="hidden" name={FILTER_PARAM.tag} value={filters.tag} /> : null}

          {groups.map((group) =>
            group.options.length ? (
              <fieldset key={group.key}>
                <legend className="mb-1.5 text-sm font-medium">{group.legend}</legend>
                <ul className="space-y-1">
                  {group.options.map((option) => {
                    const id = `${formId}-${group.key}-${option.value}`;
                    return (
                      <li key={option.value} className="flex items-center gap-2">
                        <input
                          id={id}
                          type="checkbox"
                          name={FILTER_PARAM[group.key]}
                          value={option.value}
                          defaultChecked={(filters[group.key] as string[]).includes(option.value)}
                          className="size-4 accent-[var(--accent)]"
                        />
                        <label htmlFor={id} className="text-sm text-muted">
                          {option.label}
                        </label>
                      </li>
                    );
                  })}
                </ul>
              </fieldset>
            ) : null,
          )}

          <button
            type="submit"
            className="w-full rounded-md bg-accent px-3 py-2 text-sm font-medium text-black hover:brightness-110"
          >
            Apply filters
          </button>
        </div>
      </Form>
    </div>
  );
}
