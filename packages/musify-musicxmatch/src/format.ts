/**
 * Formatting utilities for lyrics output
 */

import type { TrackMetadata, SyncedLine } from "./types";

const TRACK_URL = /\/track\/(\d{1,12})(?:[/?#]|$)/;
const ISRC_PATTERN = /^[A-Z]{2}[A-Z0-9]{3}\d{7}$/;

interface RawSyncedEntry {
  line?: string;
  text?: string;
  lrc_timestamp?: string;
  lrcTimestamp?: string;
  milliseconds?: number;
  ms?: number;
}

/**
 * Parses a track ID from a string (numeric ID or track URL)
 */
export function parseTrackId(input: string | null | undefined): string | null {
  const value = String(input ?? "").trim();
  if (/^\d{1,12}$/.test(value)) return value;
  return TRACK_URL.exec(value)?.[1] ?? null;
}

/**
 * Normalizes an ISRC (strips separators, uppercases) or returns `null`.
 */
export function parseIsrc(input: string | null | undefined): string | null {
  const value = String(input ?? "")
    .replace(/[^A-Za-z0-9]/g, "")
    .toUpperCase();
  return ISRC_PATTERN.test(value) ? value : null;
}

/**
 * Formats milliseconds as LRC timestamp [mm:ss.cc]
 */
export function formatStamp(ms: number): string {
  const total = Math.max(0, Math.round(ms));
  const minutes = Math.floor(total / 60_000);
  const seconds = Math.floor((total % 60_000) / 1000);
  const centis = Math.floor((total % 1000) / 10);
  return `[${String(minutes).padStart(2, "0")}:${String(seconds).padStart(2, "0")}.${String(centis).padStart(2, "0")}]`;
}

/**
 * Formats duration in seconds as mm:ss or hh:mm:ss
 */
export function formatDuration(seconds: number | null): string {
  const total = Number(seconds);
  if (!Number.isFinite(total) || total < 0) return "--:--";

  const hours = Math.floor(total / 3600);
  const minutes = Math.floor((total % 3600) / 60);
  const secs = Math.floor(total % 60);
  const mm = hours > 0 ? String(minutes).padStart(2, "0") : String(minutes);
  const ss = String(secs).padStart(2, "0");
  return hours > 0 ? `${hours}:${mm}:${ss}` : `${mm}:${ss}`;
}

/**
 * Formats duration for LRC length tag [mm:ss]
 */
export function formatLrcLength(seconds: number | null): string {
  const total = Math.max(0, Math.round(Number(seconds) || 0));
  return `${String(Math.floor(total / 60)).padStart(2, "0")}:${String(total % 60).padStart(2, "0")}`;
}

/**
 * Normalizes lyrics text: unifies line endings, trims trailing whitespace
 */
export function normalizeLyricsText(raw: string | null | undefined): string {
  return String(raw ?? "")
    .replace(/\r\n?/g, "\n")
    .split("\n")
    .map((line) => line.trimEnd())
    .join("\n")
    .replace(/^\n+|\n+$/g, "");
}

/**
 * Builds synced lines from various timestamp formats
 */
export function buildSyncedLines(entries: unknown[] | null | undefined): { stamp: string; text: string }[] | null {
  if (!Array.isArray(entries)) return null;

  const lines: { stamp: string; text: string }[] = [];

  for (const entry of entries) {
    if (!entry || typeof entry !== "object") continue;

    const e = entry as RawSyncedEntry;
    const text = String(e.line ?? e.text ?? "").trimEnd();
    if (!text) continue;

    let stamp =
      typeof e.lrc_timestamp === "string"
        ? e.lrc_timestamp.trim()
        : typeof e.lrcTimestamp === "string"
          ? e.lrcTimestamp.trim()
          : "";

    if (!/^\[\d{1,3}:\d{2}(?:\.\d{1,3})?\]$/.test(stamp)) {
      const ms = Number(e.milliseconds ?? e.ms);
      if (!Number.isFinite(ms) || ms < 0) continue;
      stamp = formatStamp(ms);
    }

    lines.push({ stamp, text });
  }

  return lines.length > 0 ? lines : null;
}

/**
 * Renders plain text output with track metadata header
 */
export function renderPlain(track: TrackMetadata, lyricsText: string): string {
  const artist = track.artist?.name ?? "Desconocido";
  const album = track.album?.title ?? "";
  const year = String(track.releaseDate ?? "").slice(0, 4);
  const meta = [album, year, formatDuration(track.duration)].filter(Boolean).join(" · ");
  const text = normalizeLyricsText(lyricsText);
  return `${track.title} — ${artist}\n${meta}\n\n${text}\n`;
}

/**
 * Renders LRC format with synced lyrics
 */
export function renderLrc(track: TrackMetadata, lyrics: { synced: SyncedLine[] | null }): string | null {
  const lines = buildSyncedLines(lyrics.synced as unknown[] | null);
  if (!lines) return null;

  const header = [
    `[ti:${track.title ?? ""}]`,
    `[ar:${track.artist?.name ?? ""}]`,
    `[al:${track.album?.title ?? ""}]`,
    `[length:${formatLrcLength(track.duration)}]`,
    "",
  ];

  return `${[...header, ...lines.map((line) => `${line.stamp}${line.text}`)].join("\n")}\n`;
}