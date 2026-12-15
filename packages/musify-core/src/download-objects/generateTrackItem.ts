import type { AuthContext, DownloadTrack, ProxyOptions } from "../types";
import { Single } from "./Single";
import { getAlbumInfo, getTrackData } from "../metadata";

/**
 * Genera un objeto de descarga para un track individual (deemix generateTrackItem)
 */
export async function generateTrackItem(
  auth: AuthContext,
  trackId: number,
  bitrate: any,
  options: ProxyOptions = { useProxy: true }
): Promise<Single> {
  const track = await getTrackData(auth, trackId, options);
  const album = track.ALB_ID ? await getAlbumInfo(auth, track.ALB_ID, options) : undefined;
  const uuid = generateUuid();

  return new Single(uuid, track, album, bitrate);
}

function generateUuid(): string {
  return "xxxxxxxx-xxxx-4xxx-yxxx-xxxxxxxxxxxx".replace(/[xy]/g, (c) => {
    const r = (Math.random() * 16) | 0;
    const v = c === "x" ? r : (r & 0x3) | 0x8;
    return v.toString(16);
  });
}