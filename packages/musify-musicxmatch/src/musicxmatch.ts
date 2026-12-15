/**
 * Musixmatch client - fetches lyrics without an API key by calling the
 * signed web API (`https://www.musixmatch.com/ws/1.1/*`).
 *
 * Works in React Native: only `fetch`, `URL`, `URLSearchParams` and
 * `AbortController` are used (no Node built-ins).
 */

import type {
  FetchLike,
  LyricsMatch,
  LyricsResult,
  MusicxmatchClientOptions,
  MusixmatchLyrics,
  MusixmatchTrack,
  SyncedLine,
  TrackMetadata,
  TrackSearchQuery,
} from "./types";
import { MusicxmatchError, NetworkError, ConfigError } from "./errors";
import { DEFAULT_CLIENT_KEY, signUrl } from "./signing";
import { normalizeLyricsText, parseIsrc } from "./format";
import { wrapWithProxy } from "shared";

/** Devuelve true si el error es un NetworkError con código "NETWORK". */
function isNetworkError(error: unknown): error is NetworkError {
  return (
    error instanceof Error && (error as { code?: string }).code === "NETWORK"
  );
}

const ORIGIN = "https://www.musixmatch.com";
const API_BASE = `${ORIGIN}/ws/1.1`;
const APP_ID = "mxm-com-v1.0";
const DEFAULT_USER_AGENT =
  "Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/131.0.0.0 Safari/537.36";
const DEFAULT_TOKEN_TTL_MS = 9 * 60_000;

// ---------------------------------------------------------------------------
// Raw API shapes
// ---------------------------------------------------------------------------

interface RawTrack {
  track_id?: number;
  track_name?: string;
  artist_name?: string;
  album_name?: string;
  track_length?: number;
  track_isrc?: string;
  has_lyrics?: number;
  has_subtitles?: number;
  has_richsync?: number;
  instrumental?: number;
  track_share_url?: string;
  commontrack_vanity_id?: string;
}

interface RawWriter {
  writer?: { writer_name?: string };
}

interface RawLyrics {
  lyrics_id?: number;
  lyrics_body?: string;
  lyrics_copyright?: string;
  writer_list?: RawWriter[];
  updated_time?: string;
}

interface RawSubtitle {
  subtitle_body?: string;
  subtitle_language?: string;
}

interface RawRichsync {
  richsync_body?: string;
}

interface TokenBody {
  user_token?: string;
}

interface SearchBody {
  track_list?: Array<{ track?: RawTrack }>;
}

interface TrackBody {
  track?: RawTrack;
}

interface LyricsBody {
  lyrics?: RawLyrics;
}

interface SubtitleBody {
  subtitle?: RawSubtitle;
}

interface RichsyncBody {
  richsync?: RawRichsync;
}

interface ResponseHeader {
  status_code?: number;
  hint?: string;
}

interface ApiEnvelope<T> {
  message?: {
    header?: ResponseHeader;
    body?: T;
  };
}

interface CallResult<T> {
  status: number;
  hint: string | null;
  body: T | null;
}

// ---------------------------------------------------------------------------
// Track matching
// ---------------------------------------------------------------------------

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

function stripFeatured(value: string): string {
  return value
    .replace(/\s*[([-]\s*(?:feat\.?|ft\.?|featuring|with)\b.*$/i, "")
    .replace(/\s+(?:feat\.?|ft\.?|featuring|with)\s+.*$/i, "")
    .trim();
}

function artistSimilarity(left: string, right: string): number {
  const a = normalizeText(stripFeatured(left));
  const b = normalizeText(stripFeatured(right));
  if (!a || !b) return 0;
  if (a === b) return 1;
  if (a.startsWith(`${b} `) || b.startsWith(`${a} `)) return 0.9;
  return tokenSimilarity(a, b);
}

function durationSimilarity(
  trackSeconds: number | null,
  candidateSeconds: number | null,
): number {
  if (trackSeconds === null || candidateSeconds === null) return 0.5;
  const delta = Math.abs(trackSeconds - candidateSeconds);
  if (delta <= 2) return 1;
  if (delta <= 5) return 0.75;
  if (delta <= 10) return 0.55;
  if (delta <= 20) return 0.25;
  return 0;
}

function extractArtistNames(track: TrackMetadata): string[] {
  const names: string[] = [];
  const add = (value: string | null | undefined): void => {
    const name = typeof value === "string" ? value.trim() : "";
    if (
      name &&
      !names.some((entry) => entry.toLowerCase() === name.toLowerCase())
    ) {
      names.push(name);
    }
  };
  add(track.artist?.name);
  for (const contributor of track.contributors ?? []) add(contributor);
  return names;
}

function primaryArtist(track: TrackMetadata): string {
  return extractArtistNames(track)[0] ?? "";
}

function artistLabel(track: TrackMetadata): string {
  return extractArtistNames(track).join(", ");
}

interface CandidateScore {
  score: number;
  title: number;
  artist: number;
  album: number;
  duration: number;
  durationDelta: number | null;
}

function scoreCandidate(
  candidate: MusixmatchTrack,
  track: TrackMetadata,
): CandidateScore {
  const title = titleSimilarity(track.title, candidate.trackName);
  const artists = extractArtistNames(track);
  const artist = artists.reduce(
    (best, name) =>
      Math.max(best, artistSimilarity(name, candidate.artistName)),
    0,
  );
  const album = titleSimilarity(
    track.album?.title ?? "",
    candidate.albumName ?? "",
  );
  const trackSeconds = track.duration ?? null;
  const candidateSeconds = candidate.duration;
  const duration = durationSimilarity(trackSeconds, candidateSeconds);
  const durationDelta =
    trackSeconds !== null && candidateSeconds !== null
      ? Math.abs(trackSeconds - candidateSeconds)
      : null;

  return {
    score:
      title * 55 +
      artist * 25 +
      album * 8 +
      duration * 10 +
      (candidate.hasSubtitles ? 2 : 0),
    title,
    artist,
    album,
    duration,
    durationDelta,
  };
}

function isUsable(candidate: MusixmatchTrack, score: CandidateScore): boolean {
  return (
    score.title >= 0.7 &&
    score.artist >= 0.65 &&
    score.score >= 60 &&
    (candidate.hasLyrics || candidate.hasSubtitles) &&
    !candidate.instrumental
  );
}

function toMatch(
  candidate: MusixmatchTrack,
  track: TrackMetadata | null,
  score: number,
  durationDelta: number | null,
): LyricsMatch {
  const sourceDuration = track?.duration ?? null;
  return {
    trackName: candidate.trackName || null,
    artistName: candidate.artistName || null,
    albumName: candidate.albumName,
    duration: sourceDuration ?? candidate.duration,
    score: Math.round(score),
    durationDelta,
  };
}

// ---------------------------------------------------------------------------
// LRC / richsync parsing
// ---------------------------------------------------------------------------

const LRC_TAG = /\[(\d{1,3}):(\d{2})(?:[.:](\d{1,3}))?\]/g;
const WORD_TAG = /<\d{1,3}:\d{2}(?:[.:]\d{1,3})?>/g;

function timestampToMs(
  minutes: string,
  seconds: string,
  fraction?: string,
): number {
  const minutesValue = Number(minutes);
  const secondsValue = Number(seconds);
  const fractionValue = fraction
    ? Number(String(fraction).padEnd(3, "0").slice(0, 3))
    : 0;
  return minutesValue * 60_000 + secondsValue * 1_000 + fractionValue;
}

/** Parses LRC text into timestamped lines. */
export function parseLrc(raw: string): SyncedLine[] | null {
  const lines: SyncedLine[] = [];

  for (const rawLine of String(raw ?? "")
    .replace(/\r\n?/g, "\n")
    .split("\n")) {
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
        lrcTimestamp: tag[0],
      });
    }
  }

  lines.sort((a, b) => a.milliseconds - b.milliseconds);
  return lines.length > 0 ? lines : null;
}

interface RichsyncWord {
  c?: { t?: string };
}

interface RichsyncEntry {
  ts?: number;
  te?: number;
  l?: string;
  x?: RichsyncWord[];
}

/** Parses Musixmatch richsync JSON into timestamped lines. */
export function parseRichsync(raw: string): SyncedLine[] | null {
  let parsed: unknown;
  try {
    parsed = JSON.parse(raw);
  } catch {
    return null;
  }
  if (!Array.isArray(parsed)) return null;

  const lines: SyncedLine[] = [];

  for (const entry of parsed) {
    if (!entry || typeof entry !== "object") continue;
    const item = entry as RichsyncEntry;
    const start = Number(item.ts);
    if (!Number.isFinite(start) || start < 0) continue;

    const text =
      (item.x ?? [])
        .map((word) => String(word.c?.t ?? ""))
        .join("")
        .replace(/\s+/g, " ")
        .trim() || String(item.l ?? "").trim();
    if (!text) continue;

    const end = Number(item.te);
    const duration =
      Number.isFinite(end) && end > start
        ? Math.round((end - start) * 1_000)
        : undefined;

    lines.push({
      line: text,
      milliseconds: Math.round(start * 1_000),
      duration,
    });
  }

  lines.sort((a, b) => a.milliseconds - b.milliseconds);
  return lines.length > 0 ? lines : null;
}

// ---------------------------------------------------------------------------
// Response normalization
// ---------------------------------------------------------------------------

function cleanLyricsBody(body: string): string {
  return normalizeLyricsText(
    body
      .replace(/\r\n?/g, "\n")
      .replace(/\n*\*{3,}[^\n]*\*{3,}[\s\S]*$/i, "")
      .replace(/\n*Lyrics powered by www\.musixmatch\.com[\s\S]*$/i, ""),
  );
}

function collectWriters(list: RawWriter[] | undefined): string[] {
  const writers: string[] = [];
  for (const entry of list ?? []) {
    const name = String(entry?.writer?.writer_name ?? "").trim();
    if (name && !writers.includes(name)) writers.push(name);
  }
  return writers;
}

function splitCreditList(value: string): string[] {
  return value
    .split(/\s*,\s*/)
    .map((entry) => entry.trim())
    .filter(Boolean);
}

function toMusixmatchTrack(raw: RawTrack): MusixmatchTrack | null {
  const trackId = Number(raw.track_id);
  if (!Number.isFinite(trackId) || trackId <= 0) return null;

  const duration = Number(raw.track_length);
  const isrc = String(raw.track_isrc ?? "")
    .trim()
    .toUpperCase();

  return {
    trackId,
    trackName: String(raw.track_name ?? "").trim(),
    artistName: String(raw.artist_name ?? "").trim(),
    albumName: raw.album_name ? String(raw.album_name).trim() : null,
    duration:
      Number.isFinite(duration) && duration > 0 ? Math.round(duration) : null,
    isrc: isrc || null,
    hasLyrics: raw.has_lyrics === 1,
    hasSubtitles: raw.has_subtitles === 1,
    hasRichsync: raw.has_richsync === 1,
    instrumental: raw.instrumental === 1,
    shareUrl: raw.track_share_url ? String(raw.track_share_url) : null,
    vanityId: raw.commontrack_vanity_id
      ? String(raw.commontrack_vanity_id)
      : null,
  };
}

function trackUrl(track: MusixmatchTrack): string {
  if (track.vanityId) return `${ORIGIN}/lyrics/${track.vanityId}`;
  if (track.shareUrl) {
    try {
      const url = new URL(track.shareUrl);
      url.search = "";
      return url.toString();
    } catch {
      return track.shareUrl;
    }
  }
  return `${ORIGIN}/lyrics/${encodeURIComponent(track.artistName)}/${encodeURIComponent(track.trackName)}`;
}

function normalizeTrackId(trackId: number | string): string {
  const value = String(trackId ?? "").trim();
  if (!/^\d{1,12}$/.test(value)) {
    throw new ConfigError(`ID de track inválido: ${String(trackId)}.`);
  }
  return value;
}

function describeError(error: unknown): string | null {
  if (!error) return null;
  const cause = (error as { cause?: unknown }).cause;
  if (cause) return String(cause);
  if (error instanceof Error) return error.message;
  return String(error);
}

// ---------------------------------------------------------------------------
// Client
// ---------------------------------------------------------------------------

export class MusicxmatchClient {
  #timeoutMs: number;
  #tokenTtlMs: number;
  #userAgent: string;
  #clientKey: string;
  #proxy: boolean;
  #fetch: FetchLike;
  #token: { value: string; expiresAt: number } | null = null;

  constructor(options: MusicxmatchClientOptions = {}) {
    const {
      timeoutMs = 20_000,
      tokenTtlMs = DEFAULT_TOKEN_TTL_MS,
      userAgent = DEFAULT_USER_AGENT,
      clientKey = DEFAULT_CLIENT_KEY,
      proxy = false,
      fetch: fetchImpl,
    } = options;

    if (!Number.isFinite(timeoutMs) || timeoutMs <= 0) {
      throw new ConfigError("timeoutMs debe ser un número positivo.");
    }
    if (!Number.isFinite(tokenTtlMs) || tokenTtlMs <= 0) {
      throw new ConfigError("tokenTtlMs debe ser un número positivo.");
    }

    const runtimeFetch: FetchLike =
      fetchImpl ?? ((input, init) => globalThis.fetch(input, init));
    if (typeof runtimeFetch !== "function") {
      throw new ConfigError("No hay una implementación de fetch disponible.");
    }

    this.#timeoutMs = timeoutMs;
    this.#tokenTtlMs = tokenTtlMs;
    this.#userAgent = userAgent;
    this.#clientKey = clientKey;
    this.#proxy = proxy;
    this.#fetch = runtimeFetch;
    if (this.#proxy)
      console.log(
        "🔀 MusicxmatchClient: peticiones por proxy Musify activadas",
      );
  }

  // -- Public API -----------------------------------------------------------

  /**
   * Finds lyrics for a track. Uses the ISRC when available (exact match),
   * then falls back to a scored `track.search`.
   */
  async find(track: TrackMetadata): Promise<LyricsResult> {
    const title = String(track?.title ?? "").trim();
    if (!title) {
      throw new ConfigError(
        "El track no tiene título; no se puede buscar la letra.",
      );
    }
    if (extractArtistNames(track).length === 0) {
      throw new ConfigError(
        "El track no tiene artista; no se puede buscar la letra.",
      );
    }

    const { track: matched, match } = await this.#resolve(track);
    const { lyrics, synced } = await this.#loadContent(matched.trackId);

    return this.#buildResult(matched, lyrics, synced, match);
  }

  /** Finds lyrics by ISRC (no title/artist needed). */
  async findByIsrc(isrc: string): Promise<LyricsResult> {
    const normalized = parseIsrc(isrc);
    if (!normalized) {
      throw new ConfigError(`ISRC inválido: ${String(isrc)}.`);
    }

    const track = await this.getByIsrc(normalized);
    if (!track) {
      throw new MusicxmatchError(
        "NOT_FOUND",
        `Musixmatch no encontró el ISRC ${normalized}.`,
      );
    }
    if (track.instrumental) {
      throw new MusicxmatchError(
        "INSTRUMENTAL",
        `"${track.trackName}" (${track.artistName}) es instrumental.`,
      );
    }

    const { lyrics, synced } = await this.#loadContent(track.trackId);

    return this.#buildResult(
      track,
      lyrics,
      synced,
      toMatch(track, null, 100, 0),
    );
  }

  /** Searches Musixmatch tracks by title/artist. Returns normalized tracks. */
  async search(query: TrackSearchQuery): Promise<MusixmatchTrack[]> {
    const title = String(query.title ?? "").trim();
    const artist = String(query.artist ?? "").trim();

    if (!title || !artist) {
      throw new ConfigError("La búsqueda necesita título y artista.");
    }

    const params: Array<[string, string]> = [
      ["q_track", title],
      ["q_artist", artist],
      ["page_size", "20"],
      ["s_track_rating", "desc"],
    ];

    const result = await this.#call<SearchBody>("track.search", params);
    if (result.status === 404) return [];
    if (result.status !== 200) {
      throw new NetworkError(
        "API",
        `Musixmatch track.search respondió ${result.status}.`,
        result.hint,
      );
    }

    return (result.body?.track_list ?? [])
      .map((item) => (item.track ? toMusixmatchTrack(item.track) : null))
      .filter((item): item is MusixmatchTrack => item !== null);
  }

  /** Resolves a single track by ISRC (`track.get?track_isrc=`). */
  async getByIsrc(isrc: string): Promise<MusixmatchTrack | null> {
    const normalized = parseIsrc(isrc);
    if (!normalized) {
      throw new ConfigError(`ISRC inválido: ${String(isrc)}.`);
    }

    const result = await this.#call<TrackBody>("track.get", [
      ["track_isrc", normalized],
    ]);

    if (result.status === 404) return null;
    if (result.status !== 200) {
      throw new NetworkError(
        "API",
        `Musixmatch track.get respondió ${result.status}.`,
        result.hint,
      );
    }

    const raw = result.body?.track;
    return raw ? toMusixmatchTrack(raw) : null;
  }

  /** Fetches plain lyrics + credits by Musixmatch track ID. */
  async getLyrics(trackId: number | string): Promise<MusixmatchLyrics> {
    const id = normalizeTrackId(trackId);
    const result = await this.#call<LyricsBody>("track.lyrics.get", [
      ["track_id", id],
    ]);

    const raw = result.body?.lyrics;
    if (result.status !== 200 || !raw) {
      if (result.status === 401 || result.status === 403) {
        throw new NetworkError(
          "TOKEN",
          "Musixmatch rechazó la petición de invitado para esta letra.",
          result.hint,
        );
      }
      if (result.status === 404 || (result.status === 200 && !raw)) {
        throw new MusicxmatchError(
          "NOT_FOUND",
          "No se encontraron letras para este track.",
          result.hint,
        );
      }
      throw new NetworkError(
        "API",
        `Musixmatch track.lyrics.get respondió ${result.status}.`,
        result.hint,
      );
    }

    const text = cleanLyricsBody(String(raw.lyrics_body ?? ""));
    if (!text) {
      throw new MusicxmatchError(
        "NO_LYRICS",
        "Musixmatch devolvió una letra vacía.",
      );
    }

    const credit = String(raw.lyrics_copyright ?? "").trim();
    const creditIsWriterList = /^writer\(s\)\s*:/i.test(credit);
    const writers = collectWriters(raw.writer_list);
    if (writers.length === 0 && creditIsWriterList) {
      writers.push(...splitCreditList(credit.replace(/^writer\(s\)\s*:/i, "")));
    }

    return {
      lyricsId: raw.lyrics_id ?? null,
      text,
      copyright: credit && !creditIsWriterList ? credit : null,
      writers,
      updatedTime: raw.updated_time ?? null,
    };
  }

  /**
   * Tries to fetch synced lyrics (subtitle LRC, then richsync JSON).
   * Guest access returns 403 for both, so `null` is common.
   */
  async getSynced(trackId: number | string): Promise<SyncedLine[] | null> {
    const id = normalizeTrackId(trackId);

    try {
      const subtitle = await this.#call<SubtitleBody>("track.subtitle.get", [
        ["track_id", id],
        ["subtitle_format", "lrc"],
      ]);
      const body = subtitle.body?.subtitle?.subtitle_body;
      if (subtitle.status === 200 && body) {
        const parsed = parseLrc(body);
        if (parsed) return parsed;
      }
    } catch {
      // Guest access denied or endpoint unavailable: try richsync.
    }

    try {
      const richsync = await this.#call<RichsyncBody>("track.richsync.get", [
        ["track_id", id],
      ]);
      const body = richsync.body?.richsync?.richsync_body;
      if (richsync.status === 200 && body) {
        const parsed = parseRichsync(body);
        if (parsed) return parsed;
      }
    } catch {
      // Guest access denied.
    }

    return null;
  }

  // -- Internals ------------------------------------------------------------

  async #resolve(
    track: TrackMetadata,
  ): Promise<{ track: MusixmatchTrack; match: LyricsMatch }> {
    const isrc = parseIsrc(track.isrc);
    if (isrc) {
      const exact = await this.getByIsrc(isrc);
      if (
        exact &&
        (exact.hasLyrics || exact.hasSubtitles) &&
        !exact.instrumental
      ) {
        return { track: exact, match: toMatch(exact, track, 100, 0) };
      }
    }

    const candidates = await this.search({
      title: track.title,
      artist: primaryArtist(track),
      album: track.album?.title ?? null,
      duration: track.duration ?? null,
    });

    if (candidates.length === 0) {
      throw new MusicxmatchError(
        "NOT_FOUND",
        "Musixmatch no encontró resultados para este track.",
      );
    }

    const ranked = candidates
      .map((candidate) => ({
        candidate,
        score: scoreCandidate(candidate, track),
      }))
      .sort((a, b) => b.score.score - a.score.score);

    const best = ranked.find(({ candidate, score }) =>
      isUsable(candidate, score),
    );

    if (!best) {
      const top = ranked[0];
      throw new MusicxmatchError(
        "NOT_FOUND",
        "Musixmatch no encontró una letra que coincida con el track.",
        top
          ? `Mejor candidato: "${top.candidate.trackName}" — ${top.candidate.artistName} (score ${Math.round(
              top.score.score,
            )}). Búsqueda: "${track.title}" — ${artistLabel(track)}.`
          : null,
      );
    }

    return {
      track: best.candidate,
      match: toMatch(
        best.candidate,
        track,
        best.score.score,
        best.score.durationDelta,
      ),
    };
  }

  async #loadContent(
    trackId: number,
  ): Promise<{ lyrics: MusixmatchLyrics | null; synced: SyncedLine[] | null }> {
    const [lyrics, synced] = await Promise.all([
      this.getLyrics(trackId).catch((error: unknown) => {
        if (
          error instanceof MusicxmatchError &&
          (error.code === "NOT_FOUND" || error.code === "NO_LYRICS")
        ) {
          return null;
        }
        throw error;
      }),
      this.getSynced(trackId).catch(() => null),
    ]);

    return { lyrics, synced };
  }

  #buildResult(
    track: MusixmatchTrack,
    lyrics: MusixmatchLyrics | null,
    synced: SyncedLine[] | null,
    match: LyricsMatch | null,
  ): LyricsResult {
    const text = normalizeLyricsText(
      lyrics?.text ?? (synced ?? []).map((entry) => entry.line).join("\n"),
    );

    if (!text) {
      throw new MusicxmatchError(
        "NO_LYRICS",
        `Musixmatch no tiene letra disponible para "${track.trackName}" (${track.artistName}).`,
      );
    }

    return {
      id: track.trackId,
      provider: "musicxmatch",
      providerId: track.trackId,
      url: trackUrl(track),
      text,
      copyright: lyrics?.copyright ?? null,
      writers: lyrics?.writers.length ? lyrics.writers.join(", ") : null,
      licence: null,
      synced: synced && synced.length > 0 ? synced : null,
      match,
    };
  }

  async #getToken(force = false): Promise<string | null> {
    if (!force && this.#token && this.#token.expiresAt > Date.now()) {
      return this.#token.value;
    }

    if (force) this.#token = null;

    const result = await this.#request<TokenBody>(
      "token.get",
      [["user_language", "en"]],
      null,
    );

    const token = String(result.body?.user_token ?? "").trim();
    if (!token || /^0+$/.test(token)) {
      this.#token = null;
      return null;
    }

    this.#token = {
      value: token,
      expiresAt: Date.now() + this.#tokenTtlMs,
    };
    return token;
  }

  async #call<T>(
    action: string,
    params: Array<[string, string]> = [],
    authenticated = true,
  ): Promise<CallResult<T>> {
    let token = authenticated ? await this.#getToken() : null;
    let result: CallResult<T>;

    try {
      result = await this.#request<T>(action, params, token);
    } catch (error) {
      // Musixmatch returns 403 after repeated guest requests;
      // refresh the token and retry once.
      if (authenticated && isNetworkError(error)) {
        const fresh = await this.#getToken(true);
        result = await this.#request<T>(action, params, fresh);
      } else {
        throw error;
      }
    }

    if (authenticated && result.status === 401) {
      const fresh = await this.#getToken(true);
      result = await this.#request<T>(action, params, fresh);
    }

    return result;
  }

  async #request<T>(
    action: string,
    params: Array<[string, string]>,
    token: string | null,
  ): Promise<CallResult<T>> {
    const url = new URL(`${API_BASE}/${action}`);
    for (const [key, value] of params) {
      url.searchParams.append(key, value);
    }
    url.searchParams.set("app_id", APP_ID);
    if (token) url.searchParams.set("usertoken", token);

    const signedUrl = signUrl(url.toString(), this.#clientKey);
    const finalUrl = this.#proxy ? wrapWithProxy(signedUrl) : signedUrl;

    // El edge de Musixmatch throttlea las peticiones de guest (guest token):
    // tras varios requests seguidos devuelve 405/429/503 (suele con body HTML).
    // Se reintenta con backoff exponencial antes de dar error.
    const transientStatuses = new Set([405, 429, 500, 502, 503, 504]);
    const maxRetries = 2;
    let response: Response;
    try {
      for (let attempt = 0; ; attempt += 1) {
        const controller = new AbortController();
        const timeoutId = setTimeout(() => controller.abort(), this.#timeoutMs);
        try {
          response = await this.#fetch(finalUrl, {
            headers: {
              "User-Agent": this.#userAgent,
              Accept: "application/json, text/javascript, */*; q=0.01",
              Referer: `${ORIGIN}/`,
              Origin: ORIGIN,
            },
            signal: controller.signal,
          });
        } finally {
          clearTimeout(timeoutId);
        }

        if (transientStatuses.has(response.status) && attempt < maxRetries) {
          const delayMs = 1_000 * 2 ** attempt;
          console.warn(
            `[musify-musicxmatch] HTTP ${response.status} (transitorio), reintentando en ${delayMs} ms…`,
          );
          await new Promise((resolve) => setTimeout(resolve, delayMs));
          continue;
        }
        break;
      }
    } catch (error) {
      const aborted = (error as Error)?.name === "AbortError";
      throw new NetworkError(
        aborted ? "TIMEOUT" : "NETWORK",
        aborted
          ? `Musixmatch no respondió en ${this.#timeoutMs} ms.`
          : "No se pudo contactar con Musixmatch.",
        describeError(error),
      );
    }

    const text = await response.text();
    let envelope: ApiEnvelope<T> | null = null;

    if (text) {
      try {
        envelope = JSON.parse(text) as ApiEnvelope<T>;
      } catch {
        if (!response.ok) {
          throw new NetworkError(
            "NETWORK",
            `Musixmatch respondió HTTP ${response.status}.`,
            text.slice(0, 300),
          );
        }
        throw new NetworkError(
          "API",
          "Musixmatch devolvió una respuesta que no es JSON.",
          text.slice(0, 300),
        );
      }
    }

    if (response.status === 403) {
      throw new NetworkError(
        "NETWORK",
        "Musixmatch bloqueó la petición (HTTP 403).",
        text.slice(0, 300),
      );
    }

    const header = envelope?.message?.header;
    if (!response.ok && header === undefined) {
      throw new NetworkError(
        "NETWORK",
        `Musixmatch respondió HTTP ${response.status}.`,
        text.slice(0, 300),
      );
    }

    return {
      status: header?.status_code ?? response.status,
      hint: header?.hint ?? null,
      body: envelope?.message?.body ?? null,
    };
  }
}
