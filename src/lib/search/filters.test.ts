import { describe, expect, it } from "vitest";
import {
  browseHref,
  clearedFilters,
  emptyFilters,
  hasActiveFilters,
  parseBrowseFilters,
  withFilters,
  withoutValue,
} from "./filters";
import { buildPrefixTsQuery } from "./tsquery";

describe("parseBrowseFilters", () => {
  it("defaults to an unfiltered, recently-added first page", () => {
    expect(parseBrowseFilters({})).toEqual({
      q: "",
      category: null,
      tag: null,
      difficulty: [],
      videoType: [],
      language: [],
      duration: [],
      resource: [],
      daw: [],
      plugin: [],
      sort: "recent",
      page: 1,
    });
  });

  it("parses combined, repeated filters", () => {
    const filters = parseBrowseFilters({
      q: "  rolling   bass ",
      difficulty: ["intermediate", "advanced"],
      type: "tutorial",
      daw: ["fl-studio", "ableton-live"],
      plugin: "serum",
      lang: "en",
      duration: "15-30",
      resource: "presets",
      tag: "offbeat-bass",
      page: "3",
    });
    expect(filters).toMatchObject({
      q: "rolling bass",
      difficulty: ["intermediate", "advanced"],
      videoType: ["tutorial"],
      daw: ["fl-studio", "ableton-live"],
      plugin: ["serum"],
      language: ["en"],
      duration: ["15-30"],
      resource: ["presets"],
      tag: "offbeat-bass",
      sort: "relevance",
      page: 3,
    });
  });

  it("drops invalid and duplicate values instead of failing", () => {
    const filters = parseBrowseFilters({
      difficulty: ["expert", "beginner", "beginner"],
      daw: ["FL Studio", "fl-studio", "<script>"],
      lang: "xx",
      sort: "popularity",
      page: "-2",
    });
    expect(filters.difficulty).toEqual(["beginner"]);
    expect(filters.daw).toEqual(["fl-studio"]);
    expect(filters.language).toEqual([]);
    expect(filters.sort).toBe("recent");
    expect(filters.page).toBe(1);
  });

  it("falls back from relevance sort when there is no query", () => {
    expect(parseBrowseFilters({ sort: "relevance" }).sort).toBe("recent");
    expect(parseBrowseFilters({ q: "kick", sort: "title" }).sort).toBe("title");
  });

  it("limits query length", () => {
    expect(parseBrowseFilters({ q: "a".repeat(500) }).q).toHaveLength(100);
  });

  it("takes the category from the route when provided", () => {
    expect(parseBrowseFilters({ category: "other" }, { category: "fm-percussion" }).category).toBe(
      "fm-percussion",
    );
  });
});

describe("browseHref", () => {
  it("puts the category in the path and omits defaults", () => {
    expect(browseHref(emptyFilters())).toBe("/browse");
    expect(browseHref(emptyFilters("rolling-basslines"))).toBe("/categories/rolling-basslines");
  });

  it("round-trips through parseBrowseFilters", () => {
    const filters = parseBrowseFilters({
      q: "fm hats",
      daw: ["fl-studio", "bitwig-studio"],
      difficulty: "beginner",
      sort: "duration-asc",
      page: "2",
    });
    const href = browseHref(filters);
    expect(href).toBe(
      "/browse?q=fm+hats&difficulty=beginner&daw=fl-studio&daw=bitwig-studio&sort=duration-asc&page=2",
    );
    const reparsed = parseBrowseFilters(
      Object.fromEntries(
        [...new URL(href, "http://x").searchParams.keys()].map((k) => [
          k,
          new URL(href, "http://x").searchParams.getAll(k),
        ]),
      ),
    );
    expect(reparsed).toEqual(filters);
  });
});

describe("filter helpers", () => {
  const base = parseBrowseFilters({ q: "kick", daw: ["fl-studio", "ableton-live"], page: "4" });

  it("removes a single value and resets paging", () => {
    const next = withoutValue(base, "daw", "fl-studio");
    expect(next.daw).toEqual(["ableton-live"]);
    expect(next.page).toBe(1);
  });

  it("drops relevance sort when the query is removed", () => {
    expect(withFilters(base, { q: "" }).sort).toBe("recent");
  });

  it("clears everything but keeps the category", () => {
    const filters = { ...base, category: "kick-and-bass" };
    const cleared = clearedFilters(filters);
    expect(hasActiveFilters(cleared)).toBe(false);
    expect(cleared.category).toBe("kick-and-bass");
    expect(hasActiveFilters(base)).toBe(true);
  });
});

describe("buildPrefixTsQuery", () => {
  it.each([
    ["rolling bass", "rolling:* & bass:*"],
    ["Kick & Bass", "kick:* & bass:*"],
    ["FL Studio's piano-roll!", "fl:* & studio:* & s:* & piano:* & roll:*"],
    ["sylenth1", "sylenth1:*"],
    ["hangszerelés", "hangszerelés:*"],
    ["bass bass", "bass:*"],
  ])("builds a safe query from %s", (input, expected) => {
    expect(buildPrefixTsQuery(input)).toBe(expected);
  });

  it("strips tsquery operators", () => {
    expect(buildPrefixTsQuery("a' | !b & (c):*")).toBe("a:* & b:* & c:*");
  });

  it("returns null when nothing searchable remains", () => {
    expect(buildPrefixTsQuery("  &&& !!")).toBeNull();
  });
});
