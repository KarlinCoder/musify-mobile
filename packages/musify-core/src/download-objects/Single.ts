import type { DownloadTrack } from "../types";
import { BaseDownloadObject } from "./DownloadObject";

export interface SingleTrack {
  trackAPI: DownloadTrack;
  albumAPI?: any;
}

export class Single extends BaseDownloadObject {
  single: SingleTrack;

  constructor(
    uuid: string,
    track: DownloadTrack,
    album: any,
    bitrate: any
  ) {
    super(uuid, track.SNG_TITLE, "track", bitrate, 1);
    this.single = {
      trackAPI: track,
      albumAPI: album,
    };
  }
}