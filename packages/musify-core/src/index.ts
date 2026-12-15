export {
  downloadTrack,
  downloadAlbum,
  downloadPlaylist,
} from "./download";

export type {
  DownloadOptions,
  DownloadResult,
  Progress,
  DownloadPhase,
  TrackFormat,
  DownloadTrack,
  DownloadAlbum,
  DownloadPlaylist,
  AuthContext,
  DownloadObject,
  Listener,
  ProxyOptions,
} from "./types";

export { generateBlowfishKey, decryptFile, decryptChunk, md5Async } from "./crypto";
export { getStreamUrls, generateStreamURL, generateCryptedStreamURL } from "./stream";
export { login, createDeezerClient, createAuthenticatedClient } from "./auth";
export { getTrackData, getAlbumTracks, getPlaylistTracks, getAlbumInfo, getPlaylistInfo } from "./metadata";
export { ensureMusicDirectory, publishToMusicLibrary, generateSafeFileName } from "./storage";
export {
  BaseDownloadObject,
  Single,
  Collection,
  generateTrackItem,
  generateAlbumItem,
  generatePlaylistItem,
} from "./download-objects";