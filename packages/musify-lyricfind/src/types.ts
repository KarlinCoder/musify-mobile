/**
 * Public types for musify-lyricfind.
 *
 * Everything here is plain data — no React Native / Node imports — so the
 * package stays RN-safe (fetch-only) and can be shared across runtimes.
 */

import type { ProxyOptions } from "shared";

/** Minimal fetch signature so the package works on RN and Node alike. */
export type FetchLike = (url: string, init?: RequestInit) => Promise<Response>;

/** Normalized track metadata (shape mirrors `musify-musicxmatch`). */
export interface TrackMetadata {
  /** Deezer track id when the ISRC was resolved through Deezer, else null. */
  id: string | null;
  title: string;
  duration: number | null;
  releaseDate: string | null;
  explicit: boolean;
  contributors: string[];
  artist: { name: string | null };
  album: {
    id: string | null;
    title: string | null;
    releaseDate: string | null;
  };
  /** Present when the caller already knows it; optional so that
   *  `musify-musicxmatch`'s `TrackMetadata` is directly assignable. */
  isrc?: string | null;
}

/**
 * Resolves an ISRC to track metadata. The default resolver hits the Deezer
 * public API over `fetch`; callers may inject their own (or pass metadata
 * directly) to stay fully fetch-only / offline.
 */
export type IsrcResolver = (isrc: string) => Promise<TrackMetadata | null>;

/** How a LyricFind row relates to the queried ISRC. */
export interface LyricFindMatch {
  /** The ISRC that matched (only set for `kind === "isrc"`). */
  isrc: string | null;
  kind: "isrc" | "fuzzy" | "none";
  /** 0..1 confidence; higher is better. */
  score: number;
}

/** Cross-provider track ids that LyricFind attaches to each row. */
export interface LyricFindProviderIds {
  rovi: string | null;
  gracenote: string | null;
  apple: string | null;
  deezer: string | null;
  spotify: string | null;
}

/** Normalized LyricFind track row (from the public `/search` endpoint). */
export interface LyricFindTrack {
  /** LyricFind internal id (`lfid:...`), usable for the authenticated `/lyric` call. */
  lfid: string;
  /** ISRCs LyricFind associates with this row (a track may list several). */
  isrcs: string[];
  title: string | null;
  artist: string | null;
  artistSlug: string | null;
  album: string | null;
  slug: string | null;
  /** Duration in seconds (parsed from LyricFind's `"m:ss"` string). */
  duration: number | null;
  /** ISO language code of the stored lyric (e.g. `en`). */
  language: string | null;
  /** Whether LyricFind tags this as an instrumental. */
  instrumental: boolean;
  /** ~153-char lyric preview available without credentials. */
  snippet: string | null;
  /** Whether the full lyric is viewable with a credential. */
  viewable: boolean;
  /** Whether synced (LRC) lyrics exist. */
  hasLrc: boolean;
  /** Public GLP id. */
  glp: string | null;
  providerIds: LyricFindProviderIds;
  /** Public URL to the LyricFind page (no auth needed to open it). */
  url: string | null;
  /** How this row matched the queried ISRC. */
  match: LyricFindMatch;
}

/** Result of a keyed ISRC lookup: resolved metadata + best LyricFind match. */
export interface LyricFindResult {
  isrc: string;
  metadata: TrackMetadata;
  /** All LyricFind rows the search returned, best last-resort first. */
  tracks: LyricFindTrack[];
  /** The strongest candidate, or null when the search came back empty. */
  best: LyricFindTrack | null;
  /** Public URL to the LyricFind page for the best match. */
  url: string | null;
  /** True when the best row matched by exact ISRC. */
  matchedByIsrc: boolean;
}

/**
 * Options for the client. Only `proxy`/`isrcResolver`/credentials are needed
 * for Option 3; the rest are future hooks.
 */
export interface LyricFindClientOptions {
  /** Wrap every request in the Musify proxy. */
  proxy?: ProxyOptions;
  /**
   * Custom ISRC → metadata resolver. Defaults to the Deezer public API
   * (fetched, proxy-aware). Pass a resolver (or metadata to `findByIsrc`)
   * to avoid the Deezer hop entirely.
   */
  isrcResolver?: IsrcResolver;
  /** LyricFind `useragent` param (defaults to the shared UA). */
  useragent?: string;
  /** LyricFind `territory` param (default `US`). */
  territory?: string;
  /** `Accept-Language` header. */
  lang?: string;
  showLogs?: boolean;
  /** Timeout per request in ms (`0` = none). Default 60s. */
  timeoutMs?: number;
  /** Inject a custom fetch (e.g. an RN one). Defaults to global fetch. */
  fetch?: FetchLike;

  /* ---- Credentials: unused by Option 3, kept so the call sites exist ---- */
  /** Official LyricFind account key (for `lyric.do`). */
  apiKey?: string;
  /** Official LyricFind display key. */
  displayKey?: string;
  /** Cookie `token` (for the `Authorization: Bearer` `/lyric` call). */
  token?: string;
}

/**
 * Exit codes for the CLI. Mirrors `musify-musicxmatch` so the two stay
 * scriptable in the same pipelines.
 */
export type ExitCode = 0 | 1 | 2 | 4 | 5;
