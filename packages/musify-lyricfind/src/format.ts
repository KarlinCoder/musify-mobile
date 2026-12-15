/**
 * Formatting / parsing utilities for musify-lyricfind.
 */

const ISRC_PATTERN = /^[A-Z]{2}[A-Z0-9]{3}\d{7}$/;

/**
 * Normalizes an ISRC (strips separators/dashes, uppercases) and validates the
 * 12-char shape. Returns `null` when the input is not a plausible ISRC.
 */
export function parseIsrc(input: string | null | undefined): string | null {
  const value = String(input ?? "")
    .replace(/[^A-Za-z0-9]/g, "")
    .toUpperCase();
  return ISRC_PATTERN.test(value) ? value : null;
}

/** Formats a duration in seconds as `m:ss`. */
export function formatDuration(seconds: number | null | undefined): string {
  if (seconds == null || Number.isNaN(seconds)) return "--:--";
  const total = Math.max(0, Math.round(seconds));
  const m = Math.floor(total / 60);
  const s = total % 60;
  return `${m}:${String(s).padStart(2, "0")}`;
}

/**
 * Parses a LyricFind duration to seconds. The API returns a `"m:ss"` string
 * (or a numeric seconds value); both normalize to seconds here.
 */
export function parseDurationSeconds(
  value: string | number | null | undefined,
): number | null {
  if (typeof value === "number" && Number.isFinite(value)) return value;
  const text = String(value ?? "").trim();
  if (!text) return null;
  if (/^\d+$/.test(text)) return Number(text);
  const parts = text.split(":").map((p) => Number(p));
  if (parts.every((n) => Number.isFinite(n))) {
    if (parts.length === 2) {
      const [m = 0, s = 0] = parts;
      return m * 60 + s;
    }
    if (parts.length === 3) {
      const [h = 0, m = 0, s = 0] = parts;
      return h * 3600 + m * 60 + s;
    }
  }
  return null;
}

/** Collapses blank lines and trims a lyric/text blob. */
export function normalizeText(text: string | null | undefined): string {
  return String(text ?? "")
    .replace(/\r\n?/g, "\n")
    .replace(/\n{3,}/g, "\n\n")
    .trim();
}

/** Lowercase/trimmed form used for fuzzy comparisons. */
function squash(text: string | null | undefined): string {
  return String(text ?? "")
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, " ")
    .trim();
}

/**
 * Builds the LyricFind `all=` search query from metadata. The public search
 * endpoint takes a free-text `all` query (no ISRC filter), so we combine
 * artist + title for the best signal.
 */
export function buildSearchQuery(
  metadata: { artist: { name: string | null }; title: string } | string,
): string {
  if (typeof metadata === "string") return metadata;
  const artist = squash(metadata.artist.name);
  const title = squash(metadata.title);
  return [artist, title].filter(Boolean).join(" ") || " ";
}

/**
 * Fuzzy similarity in `0..1` between two squashed strings. A substring on
 * the shorter side counts full credit, so `believer` matches `believer`.
 */
export function similarity(a: string | null, b: string | null): number {
  const x = squash(a);
  const y = squash(b);
  if (!x || !y) return 0;
  if (x === y) return 1;
  if (x.includes(y) || y.includes(x)) return 0.9;

  // Character-set overlap (dice-ish) as a cheap, allocation-light score.
  const setX = new Set(x.split(" "));
  const setY = new Set(y.split(" "));
  let common = 0;
  for (const token of setX) if (setY.has(token)) common += 1;
  const union = setX.size + setY.size - common;
  return union === 0 ? 0 : common / union;
}
