import { describe, expect, it } from "vitest";
import { SLUG_PATTERN, slugify } from "../slug";
import { SEED_CATEGORIES } from "./categories";
import { SEED_DAWS, SEED_PLUGINS } from "./controlled-values";

describe("slugify", () => {
  it.each([
    ["Kick & Bass", "kick-and-bass"],
    ["Build-ups & Transitions", "build-ups-and-transitions"],
    ["  FM   Percussion! ", "fm-percussion"],
    ["Hangszerelés", "hangszereles"],
  ])("slugifies %s", (input, expected) => {
    expect(slugify(input)).toBe(expected);
  });
});

describe("seed taxonomy", () => {
  it("defines the ten main production categories", () => {
    expect(SEED_CATEGORIES).toHaveLength(10);
  });

  it.each([
    ["categories", SEED_CATEGORIES],
    ["DAWs", SEED_DAWS],
    ["plugins", SEED_PLUGINS],
  ] as const)("%s have unique, well-formed slugs and sort orders", (_label, values) => {
    const slugs = values.map((v) => v.slug);
    expect(new Set(slugs).size).toBe(slugs.length);
    for (const slug of slugs) expect(slug).toMatch(SLUG_PATTERN);
    const orders = values.map((v) => v.sortOrder);
    expect(new Set(orders).size).toBe(orders.length);
  });

  it("derives category slugs from their names", () => {
    for (const category of SEED_CATEGORIES) {
      expect(category.slug).toBe(slugify(category.name));
      expect(category.description.length).toBeGreaterThan(20);
    }
  });
});
