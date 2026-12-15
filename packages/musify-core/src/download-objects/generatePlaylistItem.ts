import type { AuthContext, DownloadTrack, DownloadPlaylist, ProxyOptions } from "../types";
import { Collection } from "./Collection";
import { getPlaylistTracks, getPlaylistInfo } from "../metadata";

/**
 * Genera un objeto de descarga para una playlist (deemix generatePlaylistItem)
 */
export async function generatePlaylistItem(
  auth: AuthContext,
  playlistId: number,
  bitrate: any,
  options: ProxyOptions = { useProxy: true }
): Promise<Collection> {
  const playlist = await getPlaylistInfo(auth, playlistId, options);
  const tracks = await getPlaylistTracks(auth, playlistId, options);
  const uuid = generateUuid();

  return new Collection(uuid, playlist.TITLE, "playlist", tracks, undefined, playlist, bitrate);
}

function generateUuid(): string {
  return "xxxxxxxx-xxxx-4xxx-yxxx-xxxxxxxxxxxx".replace(/[xy]/g, (c) => {
    const r = (Math.random() * 16) | 0;
    const v = c === "x" ? r : (r & 0x3) | 0x8;
    return v.toString(16);
  });
}