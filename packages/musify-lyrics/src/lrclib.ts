/**
 * LRCLIB client - the sole lyrics provider
 * Searches for lyrics using track metadata from Deezer
 */

import { TrackMetadata, LyricsResult } from "./types";
import { LrclibError } from "./errors";

const API_BASE = "https://lrclib.net/api";
const USER_AGENT = "musify-lyrics/2.0.0";
const LRC_TAG = /\[(\d{1,3}):(\d{2})(?:[.:](\d{1,3}))?\]/g;
const WORD_TAG = /<\d{1,3}:\d{2}(?:[.:]\d{1,3})?>/g;

interface LrclibRecord {
  id: number;
  trackName: string;
  artistName: string;
  albumName: string;
  duration: number;
  instrumental: boolean;
  plainLyrics: string | null;
  syncedLyrics: string | null;
}

function normalizeText(value: string): string {
  return value
    .normalize("NFKD")
    .replace(/\p{M}/gu, "")
    .toLowerCase()
    .replace(/&/g, " and ")
    .replace(/[^\p{L}\p{N}]+/gu, " ")
    .trim();
}

function tokenSimilarity(a: string, b: string): number {
  const tokensA = new Set(a.split(" "));
  const tokensB = new Set(b.split(" "));
  let shared = 0;
  for (const token of tokensA) {
    if (tokensB.has(token)) shared += 1;
  }
  const union = tokensA.size + tokensB.size - shared;
  return union > 0 ? shared / union : 0;
}

function titleSimilarity(left: string, right: string): number {
  const a = normalizeText(left);
  const b = normalizeText(right);
  if (!a || !b) return 0;
  if (a === b) return 1;
  if (a.startsWith(`${b} `) || b.startsWith(`${a} `)) return 0.9;
  return tokenSimilarity(a, b);
}

function extractArtistNames(track: TrackMetadata): string[] {
  const names: string[] = [];
  const add = (value: string | null | undefined): void => {
    const name = typeof value === "string" ? value.trim() : "";
    if (name && !names.some((entry) => entry.toLowerCase() === name.toLowerCase())) {
      names.push(name);
    }
  };
  add(track.artist.name);
  for (const contributor of track.contributors) add(contributor);
  return names;
}

function artistLabel(track: TrackMetadata): string {
  return extractArtistNames(track).join(", ");
}

function artistSimilarity(left: string, right: string): number {
  const a = normalizeText(left);
  const b = normalizeText(right);
  if (!a || !b) return 0;
  if (a === b) return 1;
  return tokenSimilarity(a, b);
}

function toSeconds(value: number | null): number | null {
  const seconds = Number(value);
  return Number.isFinite(seconds) && seconds > 0 ? seconds : null;
}

function durationSimilarity(trackSeconds: number | null, candidateSeconds: number | null): number {
  if (trackSeconds === null || candidateSeconds === null) return 0.5;
  const delta = Math.abs(trackSeconds - candidateSeconds);
  if (delta <= 2) return 1;
  if (delta <= 5) return 0.75;
  if (delta <= 10) return 0.4;
  if (delta <= 20) return 0.15;
  return 0;
}

interface CandidateScore {
  score: number;
  title: number;
  artist: number;
  album: number;
  duration: number;
  hasLyrics: boolean;
  durationDelta: number | null;
}

function scoreCandidate(candidate: LrclibRecord, track: TrackMetadata): CandidateScore {
  const title = titleSimilarity(track.title, candidate.trackName);
  const artist = artistSimilarity(artistLabel(track), candidate.artistName);
  const album = titleSimilarity(track.album?.title ?? "", candidate.albumName);
  const trackSeconds = toSeconds(track.duration);
  const candidateSeconds = toSeconds(candidate.duration);
  const duration = durationSimilarity(trackSeconds, candidateSeconds);
  const hasLyrics = Boolean(
    (typeof candidate.plainLyrics === "string" && candidate.plainLyrics.trim()) ||
      (typeof candidate.syncedLyrics === "string" && candidate.syncedLyrics.trim()),
  );

  return {
    score: title * 55 + artist * 25 + album * 8 + duration * 10 + (candidate.syncedLyrics ? 2 : 0),
    title,
    artist,
    album,
    duration,
    hasLyrics,
    durationDelta:
      trackSeconds !== null && candidateSeconds !== null
        ? Math.abs(trackSeconds - candidateSeconds)
        : null,
  };
}

function isUsable(candidate: LrclibRecord, score: CandidateScore): boolean {
  return (
    score.title >= 0.75 &&
    score.artist >= 0.7 &&
    score.score >= 65 &&
    score.hasLyrics &&
    !candidate.instrumental
  );
}

function timestampToMs(minutes: string, seconds: string, fraction?: string): number {
  const minutesValue = Number(minutes);
  const secondsValue = Number(seconds);
  const fractionValue = fraction
    ? Number(String(fraction).padEnd(3, "0").slice(0, 3))
    : 0;
  return minutesValue * 60_000 + secondsValue * 1_000 + fractionValue;
}

export function parseLrc(raw: string): { line: string; milliseconds: number }[] | null {
  const lines: { line: string; milliseconds: number }[] = [];

  for (const rawLine of String(raw ?? "").replace(/\r\n?/g, "\n").split("\n")) {
    const tags = [...rawLine.matchAll(LRC_TAG)];
    if (tags.length === 0) continue;

    const text = rawLine
      .replace(LRC_TAG, "")
      .replace(WORD_TAG, "")
      .replace(/\s+/g, " ")
      .trim();

    if (!text) continue;

    for (const tag of tags) {
      lines.push({
        line: text,
        milliseconds: timestampToMs(tag[1] ?? "0", tag[2] ?? "0", tag[3]),
      });
    }
  }

  lines.sort((a, b) => a.milliseconds - b.milliseconds);
  return lines.length > 0 ? lines : null;
}

function plainFromRecord(record: LrclibRecord): string {
  const raw = String(record.plainLyrics ?? "");
  if (!raw.trim()) return "";

  return raw
    .replace(/\r\n?/g, "\n")
    .split("\n")
    .map((line) => line.replace(LRC_TAG, "").replace(WORD_TAG, "").trim())
    .join("\n")
    .replace(/^\n+|\n+$/g, "");
}

function normalizeRecord(record: LrclibRecord, score: CandidateScore): LyricsResult {
  const synced = parseLrc(record.syncedLyrics ?? "");
  let text = plainFromRecord(record);

  if (!text.trim() && synced) {
    text = synced.map((entry) => entry.line).join("\n");
  }

  if (!text.trim()) {
    throw new LrclibError(
      "NO_LYRICS",
      "LRCLIB devolvió un registro sin texto de letra.",
    );
  }

  return {
    id: record.id ?? null,
    provider: "lrclib",
    providerId: record.id ?? null,
    url: record.id ? `${API_BASE}/get/${record.id}` : "https://lrclib.net/",
    text,
    copyright: null,
    writers: null,
    licence: null,
    synced: synced ?? null,
    match: {
      trackName: record.trackName ?? null,
      artistName: record.artistName ?? null,
      albumName: record.albumName ?? null,
      duration: toSeconds(record.duration),
      score: Math.round(score.score),
      durationDelta: score.durationDelta,
    },
  };
}

export class LrclibClient {
  #timeoutMs: number;
  #userAgent: string;

  constructor({ timeoutMs = 20_000, userAgent = USER_AGENT } = {}) {
    this.#timeoutMs = timeoutMs;
    this.#userAgent = userAgent;
  }

  /**
   * Finds lyrics for a track using its metadata from Deezer
   */
  async find(track: TrackMetadata): Promise<LyricsResult> {
    const title = String(track?.title ?? "").trim();
    const artist = artistLabel(track);

    if (!title || !artist) {
      throw new LrclibError(
        "NOT_FOUND",
        "No hay metadatos suficientes para buscar la letra en LRCLIB.",
      );
    }

    // Try exact match first
    const exact = await this.#get(track);
    let sawInstrumental = false;

    if (exact) {
      const exactScore = scoreCandidate(exact, track);
      sawInstrumental = exact.instrumental && exactScore.title >= 0.75 && exactScore.artist >= 0.6;
      if (isUsable(exact, exactScore)) {
        return normalizeRecord(exact, exactScore);
      }
    }

    // Fall back to search
    const results = await this.#search(track);
    const ranked = results
      .map((candidate) => ({
        candidate,
        score: scoreCandidate(candidate, track),
      }))
      .sort((a, b) => b.score.score - a.score.score);

    const best = ranked.find(({ candidate, score }) => isUsable(candidate, score));

    if (best) {
      return normalizeRecord(best.candidate, best.score);
    }

    sawInstrumental ||= ranked.some(
      ({ candidate, score }) => candidate.instrumental && score.title >= 0.75 && score.artist >= 0.6,
    );

    if (sawInstrumental) {
      throw new LrclibError(
        "INSTRUMENTAL",
        "LRCLIB solo encontró una versión instrumental de este track.",
      );
    }

    throw new LrclibError(
      "NOT_FOUND",
      "LRCLIB no encontró una letra que coincida con el track de Deezer.",
    );
  }

  async #get(track: TrackMetadata): Promise<LrclibRecord | null> {
    const params = new URLSearchParams({
      track_name: String(track.title),
      artist_name: artistLabel(track),
    });

    if (track.album?.title) params.set("album_name", String(track.album.title));
    if (Number.isFinite(Number(track.duration ?? 0)) && Number(track.duration ?? 0) > 0) {
      params.set("duration", String(Math.round(Number(track.duration))));
    }

    const data = await this.#request<LrclibRecord | LrclibRecord[]>(`${API_BASE}/get?${params}`);
    if (!data) return null;
    return Array.isArray(data) ? (data[0] ?? null) : data;
  }

  async #search(track: TrackMetadata): Promise<LrclibRecord[]> {
    const params = new URLSearchParams({
      track_name: String(track.title),
      artist_name: artistLabel(track),
    });

    if (track.album?.title) params.set("album_name", String(track.album.title));

    let data = await this.#request<LrclibRecord[]>(`${API_BASE}/search?${params}`);
    let results = Array.isArray(data) ? data : [];

    if (results.length === 0 && params.has("album_name")) {
      params.delete("album_name");
      data = await this.#request<LrclibRecord[]>(`${API_BASE}/search?${params}`);
      results = Array.isArray(data) ? data : [];
    }

    return results;
  }

  async #request<T>(url: string): Promise<T | null> {
    let response: Response;
    try {
      const controller = new AbortController();
      const timeoutId = setTimeout(() => controller.abort(), this.#timeoutMs);
      try {
        response = await fetch(url, {
          headers: {
            "User-Agent": this.#userAgent,
            Accept: "application/json",
          },
          signal: controller.signal,
        });
      } finally {
        clearTimeout(timeoutId);
      }
    } catch (err) {
      const reason = (err as Error & { cause?: { code?: string } })?.cause?.code ?? (err as Error).name ?? "desconocido";
      throw new LrclibError(
        "NETWORK",
        `No se pudo contactar con LRCLIB (${reason}).`,
        String((err as Error & { cause?: unknown })?.cause ?? err),
      );
    }

    const text = await response.text();

    if (response.status === 404) return null;

    if (!response.ok) {
      throw new LrclibError(
        "NETWORK",
        `LRCLIB respondió HTTP ${response.status}.`,
        text.slice(0, 500),
      );
    }

    try {
      return text ? JSON.parse(text) : null;
    } catch {
      throw new LrclibError(
        "API",
        "LRCLIB devolvió una respuesta que no es JSON.",
        text.slice(0, 500),
      );
    }
  }
}