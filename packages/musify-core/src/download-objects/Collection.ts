import type { DownloadTrack, DownloadAlbum, DownloadPlaylist } from "../types";
import { BaseDownloadObject } from "./DownloadObject";

export interface CollectionData {
  tracks: DownloadTrack[];
  albumAPI?: DownloadAlbum;
  playlistAPI?: DownloadPlaylist;
}

export class Collection extends BaseDownloadObject {
  collection: CollectionData;

  constructor(
    uuid: string,
    title: string,
    type: "album" | "playlist",
    tracks: DownloadTrack[],
    album: DownloadAlbum | undefined,
    playlist: DownloadPlaylist | undefined,
    bitrate: any
  ) {
    super(uuid, title, type, bitrate, tracks.length);
    this.collection = {
      tracks,
      albumAPI: album,
      playlistAPI: playlist,
    };
  }
}