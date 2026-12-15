/**
 * deezer-downloader - Public API
 * Descarga y descifra pistas de Deezer usando deezer-graphql + deemix crypto
 */

export { downloadTrack, downloadTracks } from "./downloader";
export type {
  DownloadOptions,
  Progress,
  DownloadResult,
  DownloadPhase,
  TrackMetadata,
} from "./types";