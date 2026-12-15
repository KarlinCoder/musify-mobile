/**
 * musify-musicxmatch - React Native compatible
 * Fetch lyrics from Musixmatch without an API key (signed web API).
 */

// Types
export type {
  TrackMetadata,
  TrackSearchQuery,
  MusixmatchTrack,
  MusixmatchLyrics,
  MusicxmatchClientOptions,
  FetchLike,
  LyricsResult,
  SyncedLine,
  LyricsMatch,
  CliOptions,
  Config,
  ExitCode,
} from "./types";

// Errors
export {
  MusicxmatchError,
  ConfigError,
  NetworkError,
  UsageError,
} from "./errors";

// Musixmatch client (lyrics provider) - works in React Native via fetch API
export { MusicxmatchClient, parseLrc, parseRichsync } from "./musicxmatch";
export { signUrl, DEFAULT_CLIENT_KEY } from "./signing";

// Formatting
export {
  parseTrackId,
  parseIsrc,
  formatStamp,
  formatDuration,
  formatLrcLength,
  normalizeLyricsText,
  buildSyncedLines,
  renderPlain,
  renderLrc,
} from "./format";

// CLI is a standalone entry point (see cli.ts), not re-exported from index
