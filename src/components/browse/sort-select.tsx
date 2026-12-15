"use client";

import { FILTER_PARAM, SORT_KEYS, SORT_LABELS, type SortKey } from "@/lib/search/filters";

// The default sort is submitted as "" so it adapts: best match while searching,
// recently added otherwise. Choosing "Recently added" during a search is explicit.

/** Sort control associated with the filter form through the `form` attribute. */
export function SortSelect({
  formId,
  value,
  hasQuery,
}: {
  formId: string;
  value: SortKey;
  hasQuery: boolean;
}) {
  const defaultKey: SortKey = hasQuery ? "relevance" : "recent";
  const options = SORT_KEYS.filter((key) => key !== "relevance" || hasQuery);
  return (
    <div className="flex items-center gap-2">
      <label htmlFor={`${formId}-sort`} className="text-sm text-muted">
        Sort by
      </label>
      <select
        id={`${formId}-sort`}
        name={FILTER_PARAM.sort}
        form={formId}
        defaultValue={value === defaultKey ? "" : value}
        onChange={() => {
          const form = document.getElementById(formId);
          if (form instanceof HTMLFormElement) form.requestSubmit();
        }}
        className="h-9 rounded-md border border-white/15 bg-surface px-2 text-sm"
      >
        {options.map((key) => (
          <option key={key} value={key === defaultKey ? "" : key}>
            {SORT_LABELS[key]}
          </option>
        ))}
      </select>
    </div>
  );
}
