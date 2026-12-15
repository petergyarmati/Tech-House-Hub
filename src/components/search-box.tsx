import Form from "next/form";

/** Site-wide search. Submits to /browse with client-side navigation (works without JS). */
export function SearchBox({
  id,
  size = "md",
  defaultValue,
}: {
  id: string;
  size?: "md" | "lg";
  defaultValue?: string;
}) {
  const large = size === "lg";
  return (
    <Form action="/browse" role="search" className="flex w-full gap-2">
      <label htmlFor={id} className="sr-only">
        Search tutorials
      </label>
      <input
        id={id}
        name="q"
        type="search"
        defaultValue={defaultValue}
        maxLength={100}
        placeholder={large ? "Try “rolling bassline”, “FM hats” or “Serum”" : "Search techniques…"}
        className={`min-w-0 flex-1 rounded-md border border-white/15 bg-surface px-3 text-foreground placeholder:text-muted/70 ${
          large ? "h-12 text-base" : "h-9 text-sm"
        }`}
      />
      <button
        type="submit"
        className={`shrink-0 rounded-md bg-accent px-4 font-medium text-black hover:brightness-110 ${
          large ? "h-12" : "h-9 text-sm"
        }`}
      >
        Search
      </button>
    </Form>
  );
}
