/**
 * Helpers for working with YouTube identifiers and official URLs.
 * No network access: these only parse and build URLs.
 */

const VIDEO_ID_PATTERN = /^[A-Za-z0-9_-]{11}$/;

const YOUTUBE_HOSTS = new Set([
  "youtube.com",
  "www.youtube.com",
  "m.youtube.com",
  "music.youtube.com",
  "youtube-nocookie.com",
  "www.youtube-nocookie.com",
]);

const PATH_PREFIXES = ["/embed/", "/shorts/", "/live/", "/v/"];

export function isYouTubeVideoId(value: string): boolean {
  return VIDEO_ID_PATTERN.test(value);
}

/**
 * Extracts the 11-character video ID from a bare ID or a YouTube URL.
 * Returns null for anything that is not clearly a single YouTube video.
 */
export function parseYouTubeVideoId(input: string): string | null {
  const value = input.trim();
  if (isYouTubeVideoId(value)) return value;

  let url: URL;
  try {
    url = new URL(/^https?:\/\//i.test(value) ? value : `https://${value}`);
  } catch {
    return null;
  }
  if (url.protocol !== "https:" && url.protocol !== "http:") return null;

  const host = url.hostname.toLowerCase();
  let candidate: string | null = null;

  if (host === "youtu.be") {
    candidate = url.pathname.slice(1).split("/")[0] ?? null;
  } else if (YOUTUBE_HOSTS.has(host)) {
    if (url.pathname === "/watch") {
      candidate = url.searchParams.get("v");
    } else {
      const prefix = PATH_PREFIXES.find((p) => url.pathname.startsWith(p));
      if (prefix) candidate = url.pathname.slice(prefix.length).split("/")[0] ?? null;
    }
  }

  return candidate && isYouTubeVideoId(candidate) ? candidate : null;
}

export function youTubeWatchUrl(videoId: string, startSeconds?: number): string {
  const url = new URL("https://www.youtube.com/watch");
  url.searchParams.set("v", videoId);
  if (startSeconds !== undefined && startSeconds > 0) {
    url.searchParams.set("t", `${Math.floor(startSeconds)}s`);
  }
  return url.toString();
}

/** Official privacy-enhanced embed URL for the IFrame player. */
export function youTubeEmbedUrl(
  videoId: string,
  startSeconds?: number,
  options: { autoplay?: boolean } = {},
): string {
  const url = new URL(`https://www.youtube-nocookie.com/embed/${videoId}`);
  if (startSeconds !== undefined && startSeconds > 0) {
    url.searchParams.set("start", String(Math.floor(startSeconds)));
  }
  // Only after an explicit user action, such as choosing a chapter.
  if (options.autoplay) url.searchParams.set("autoplay", "1");
  return url.toString();
}

/** Standard thumbnail served by YouTube for every public video. */
export function youTubeThumbnailUrl(videoId: string): string {
  return `https://i.ytimg.com/vi/${videoId}/hqdefault.jpg`;
}
