import { describe, expect, it } from "vitest";
import { formatDate, formatDuration, pluralize } from "./format";

describe("formatDuration", () => {
  it.each([
    [0, "0 sec"],
    [45, "45 sec"],
    [60, "1 min"],
    [12 * 60 + 20, "12 min"],
    [3600, "1 h"],
    [3600 + 5 * 60, "1 h 5 min"],
  ])("formats %d seconds as %s", (input, expected) => {
    expect(formatDuration(input)).toBe(expected);
  });
});

describe("formatDate", () => {
  it("formats ISO dates without timezone drift", () => {
    expect(formatDate("2026-01-05")).toBe("5 Jan 2026");
  });

  it("returns the input when it is not a date", () => {
    expect(formatDate("unknown")).toBe("unknown");
  });
});

describe("pluralize", () => {
  it("handles singular and plural", () => {
    expect(pluralize(1, "tutorial")).toBe("1 tutorial");
    expect(pluralize(3, "tutorial")).toBe("3 tutorials");
  });
});
