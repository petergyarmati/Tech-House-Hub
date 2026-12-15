import { describe, expect, it } from "vitest";
import {
  parseYouTubeVideoId,
  youTubeEmbedUrl,
  youTubeThumbnailUrl,
  youTubeWatchUrl,
} from "./youtube";

// "aaaaaaaaaaa"-style placeholders: syntactically valid IDs, not real videos.
const ID = "Abc_123-xyZ";

describe("parseYouTubeVideoId", () => {
  it.each([
    [ID],
    [`https://www.youtube.com/watch?v=${ID}`],
    [`https://youtube.com/watch?v=${ID}&t=42s&list=PL123`],
    [`https://m.youtube.com/watch?v=${ID}`],
    [`https://music.youtube.com/watch?v=${ID}`],
    [`https://youtu.be/${ID}`],
    [`https://youtu.be/${ID}?t=10`],
    [`https://www.youtube.com/shorts/${ID}`],
    [`https://www.youtube.com/embed/${ID}`],
    [`https://www.youtube-nocookie.com/embed/${ID}?start=5`],
    [`https://www.youtube.com/live/${ID}`],
    [`www.youtube.com/watch?v=${ID}`],
    [`  ${ID}  `],
  ])("extracts the ID from %s", (input) => {
    expect(parseYouTubeVideoId(input)).toBe(ID);
  });

  it.each([
    [""],
    ["not a url"],
    ["Abc_123-xy"], // 10 chars
    ["Abc_123-xyZZ"], // 12 chars
    [`https://vimeo.com/${ID}`],
    [`https://evil.example/watch?v=${ID}`],
    [`https://youtube.com.evil.example/watch?v=${ID}`],
    ["https://www.youtube.com/watch?v=short"],
    ["https://www.youtube.com/playlist?list=PL123"],
    ["https://www.youtube.com/@somechannel"],
    [`javascript:alert('${ID}')`],
  ])("rejects %s", (input) => {
    expect(parseYouTubeVideoId(input)).toBeNull();
  });
});

describe("URL builders", () => {
  it("builds canonical watch URLs with optional timestamps", () => {
    expect(youTubeWatchUrl(ID)).toBe(`https://www.youtube.com/watch?v=${ID}`);
    expect(youTubeWatchUrl(ID, 265)).toBe(`https://www.youtube.com/watch?v=${ID}&t=265s`);
    expect(youTubeWatchUrl(ID, 0)).toBe(`https://www.youtube.com/watch?v=${ID}`);
  });

  it("builds privacy-enhanced embed URLs", () => {
    expect(youTubeEmbedUrl(ID, 90.7)).toBe(`https://www.youtube-nocookie.com/embed/${ID}?start=90`);
    expect(youTubeEmbedUrl(ID, 0, { autoplay: true })).toBe(
      `https://www.youtube-nocookie.com/embed/${ID}?autoplay=1`,
    );
  });

  it("builds thumbnail URLs", () => {
    expect(youTubeThumbnailUrl(ID)).toBe(`https://i.ytimg.com/vi/${ID}/hqdefault.jpg`);
  });
});
