/**
 * Parses an editor-entered timestamp into whole seconds.
 * Accepts "265", "4:25", "04:25" and "1:02:03". Returns null when invalid.
 */
export function parseTimestamp(input: string): number | null {
  const value = input.trim();
  if (/^\d+$/.test(value)) return Number(value);

  const match = /^(?:(\d+):)?(\d{1,2}):(\d{2})$/.exec(value);
  if (!match) return null;

  const hours = match[1] ? Number(match[1]) : 0;
  const minutes = Number(match[2]);
  const seconds = Number(match[3]);
  if (seconds > 59) return null;
  // With an hours part, minutes must also be < 60 ("1:75:00" is invalid).
  if (match[1] && minutes > 59) return null;

  return hours * 3600 + minutes * 60 + seconds;
}

/** Formats seconds as "m:ss" or "h:mm:ss". */
export function formatTimestamp(totalSeconds: number): string {
  const safe = Math.max(0, Math.floor(totalSeconds));
  const hours = Math.floor(safe / 3600);
  const minutes = Math.floor((safe % 3600) / 60);
  const seconds = safe % 60;
  const ss = String(seconds).padStart(2, "0");
  if (hours > 0) return `${hours}:${String(minutes).padStart(2, "0")}:${ss}`;
  return `${minutes}:${ss}`;
}
