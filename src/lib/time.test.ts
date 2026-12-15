import { describe, expect, it } from "vitest";
import { formatTimestamp, parseTimestamp } from "./time";

describe("parseTimestamp", () => {
  it.each([
    ["0", 0],
    ["265", 265],
    ["4:25", 265],
    ["04:25", 265],
    ["12:10", 730],
    ["1:02:03", 3723],
    ["90:00", 5400],
    [" 7:35 ", 455],
  ])("parses %s as %d seconds", (input, expected) => {
    expect(parseTimestamp(input)).toBe(expected);
  });

  it.each([[""], ["4:5"], ["4:60"], ["1:60:00"], ["-5"], ["abc"], ["1:2:3:4"], ["4.5"]])(
    "rejects %s",
    (input) => {
      expect(parseTimestamp(input)).toBeNull();
    },
  );
});

describe("formatTimestamp", () => {
  it.each([
    [0, "0:00"],
    [5, "0:05"],
    [265, "4:25"],
    [3723, "1:02:03"],
    [-3, "0:00"],
  ])("formats %d as %s", (input, expected) => {
    expect(formatTimestamp(input)).toBe(expected);
  });

  it("round-trips with parseTimestamp", () => {
    for (const seconds of [0, 59, 60, 3599, 3600, 7322]) {
      expect(parseTimestamp(formatTimestamp(seconds))).toBe(seconds);
    }
  });
});
