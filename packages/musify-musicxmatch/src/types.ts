/**
 * Core type definitions for musify-musicxmatch
 */

export interface TrackMetadata {
  id: string;
  title: string;
  duration: number | null;
  releaseDate: string | null;
  explicit: boolean;
  contributors: string[];
  artist: { name: string | null };
  album: { id: string | null; title: string | null; releaseDate: string | null };
  isrc?: string | null;
}

/** Minimal metadata needed to search Musixmatch. */
export interface TrackSearchQuery {
  title: string;
  artist: string;
  album?: string | null;
  duration?: number | null;
}

/** A Musixmatch track as returned by `track.get` / `track.search`. */
export interface MusixmatchTrack {
  trackId: number;
  trackName: string;
  artistName: string;
  albumName: string | null;
  /** Duration in seconds (when Musixmatch provides it). */
  duration: number | null;
  isrc: string | null;
  hasLyrics: boolean;
  hasSubtitles: boolean;
  hasRichsync: boolean;
  instrumental: boolean;
  shareUrl: string | null;
  /** `artist-vanity/track-vanity`, usable as `/lyrics/<vanityId>`. */
  vanityId: string | null;
}

/** Plain lyrics plus credits. */
export interface MusixmatchLyrics {
  lyricsId: number | null;
  text: string;
  copyright: string | null;
  writers: string[];
  updatedTime: string | null;
}

export interface LyricsResult {
  id: string | number | null;
  provider: "musicxmatch";
  providerId: string | number | null;
  url: string;
  text: string;
  copyright: string | null;
  writers: string | null;
  licence: string | null;
  synced: SyncedLine[] | null;
  match: LyricsMatch | null;
}

export interface SyncedLine {
  line: string;
  milliseconds: number;
  lrcTimestamp?: string;
  duration?: number;
}

export interface LyricsMatch {
  trackName: string | null;
  artistName: string | null;
  albumName: string | null;
  duration: number | null;
  score: number;
  durationDelta: number | null;
}

export interface CliOptions {
  input: string | null;
  lrc: boolean;
  json: boolean;
  proxy: boolean;
  out: string | null;
  help: boolean;
}

/** Minimal `fetch` signature, injectable for custom HTTP stacks. */
export type FetchLike = (
  input: string,
  init?: RequestInit,
) => Promise<Response>;

export interface MusicxmatchClientOptions {
  /** Per-request timeout in milliseconds (default 20s). */
  timeoutMs?: number;
  /** How long the guest token is reused (default 10 minutes). */
  tokenTtlMs?: number;
  /** User-Agent sent with every request. */
  userAgent?: string;
  /** Overrides the signing key (only needed if Musixmatch rotates it). */
  clientKey?: string;
  /** Custom fetch implementation (defaults to `globalThis.fetch`). */
  fetch?: FetchLike;
  /**
   * Route every request through the Musify proxy (`wrapWithProxy`).
   * When `true` the signed Musixmatch URL is wrapped in the proxy's
   * `?url=` parameter; when `false` (default) requests go directly to
   * `www.musixmatch.com`.
   */
  proxy?: boolean;
}

/** @deprecated use `MusicxmatchClientOptions`. */
export type Config = MusicxmatchClientOptions;

export type ExitCode =
  | 0 // Success
  | 2 // Config/usage error
  | 4 // Not found / no lyrics / instrumental
  | 5 // Network/API error
  | 1; // Unexpected error
