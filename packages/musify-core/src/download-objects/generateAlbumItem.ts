import type { AuthContext, DownloadTrack, DownloadAlbum, ProxyOptions } from "../types";
import { Collection } from "./Collection";
import { getAlbumTracks, getAlbumInfo } from "../metadata";

/**
 * Genera un objeto de descarga para un álbum (deemix generateAlbumItem)
 */
export async function generateAlbumItem(
  auth: AuthContext,
  albumId: number,
  bitrate: any,
  options: ProxyOptions = { useProxy: true }
): Promise<Collection> {
  const album = await getAlbumInfo(auth, albumId, options);
  const tracks = await getAlbumTracks(auth, albumId, options);
  const uuid = generateUuid();

  return new Collection(uuid, album.ALB_TITLE, "album", tracks, album, undefined, bitrate);
}

function generateUuid(): string {
  return "xxxxxxxx-xxxx-4xxx-yxxx-xxxxxxxxxxxx".replace(/[xy]/g, (c) => {
    const r = (Math.random() * 16) | 0;
    const v = c === "x" ? r : (r & 0x3) | 0x8;
    return v.toString(16);
  });
}