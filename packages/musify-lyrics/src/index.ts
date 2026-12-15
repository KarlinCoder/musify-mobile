/**
 * musify-lyrics - React Native compatible
 * Fetch lyrics for Deezer tracks using LRCLIB as the sole lyrics provider
 */

// Types
export type {
  TrackMetadata,
  LyricsResult,
  SyncedLine,
  LyricsMatch,
  CliOptions,
  Config,
  ExitCode,
} from "./types";

// Errors
export {
  LyricsError,
  ConfigError,
  DeezerError,
  LrclibError,
  UsageError,
} from "./errors";

// LRCLIB client (lyrics provider) - works in React Native via fetch API
export { LrclibClient, parseLrc } from "./lrclib";

// Formatting
export {
  parseTrackId,
  formatStamp,
  formatDuration,
  formatLrcLength,
  normalizeLyricsText,
  buildSyncedLines,
  renderPlain,
  renderLrc,
} from "./format";