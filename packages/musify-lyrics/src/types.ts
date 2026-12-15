/**
 * Core type definitions for musify-lyrics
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
}

export interface LyricsResult {
  id: string | number | null;
  provider: "lrclib";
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
  out: string | null;
  help: boolean;
}

export interface Config {
  arl: string;
  proxy: string | null;
  timeoutMs: number;
}

export type ExitCode =
  | 0 // Success
  | 2 // Config/usage error
  | 4 // Not found / no lyrics / instrumental
  | 5 // Network/API error
  | 1; // Unexpected error