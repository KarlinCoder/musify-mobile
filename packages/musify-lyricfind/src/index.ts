/**
 * musify-lyricfind — React Native compatible.
 *
 * Search & fetch lyrics from `lyrics.lyricfind.com` keyed by ISRC.
 * No credentials needed to search + read metadata / snippet / availability
 * / public URL; full-lyrics retrieval requires a `token` or
 * `apiKey` + `displayKey` (see `getLyrics`).
 */

// Types
export type {
  FetchLike,
  TrackMetadata,
  IsrcResolver,
  LyricFindMatch,
  LyricFindProviderIds,
  LyricFindTrack,
  LyricFindResult,
  LyricFindClientOptions,
  ExitCode,
} from "./types";

// Errors
export {
  LyricFindError,
  ConfigError,
  NetworkError,
  UsageError,
  NoMatchError,
  AuthRequiredError,
} from "./errors";

// Client + factory
export { LyricFindClient, createLyricFindClient } from "./lyricfind";

// Resolution + matching helpers
export { defaultIsrcResolver, rankTracks, computeMatch } from "./matching";

// Formatting / parsing
export {
  parseIsrc,
  formatDuration,
  parseDurationSeconds,
  normalizeText,
  buildSearchQuery,
  similarity,
} from "./format";

// The CLI is a standalone entry point (see cli.ts), not re-exported here.
