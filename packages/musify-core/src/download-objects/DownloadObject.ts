import type { Listener, TrackFormat } from "../types";

export interface DownloadObject {
  uuid: string;
  title: string;
  type: "track" | "album" | "playlist";
  bitrate: TrackFormat;
  size: number;
  progress: number;
  progressNext: number;
  downloaded: number;
  failed: number;
  errors: any[];
  files: any[];
  isCanceled: boolean;
  extrasPath?: string;
  updateProgress: (listener: Listener) => void;
  completeTrackProgress: (listener: Listener) => void;
}

export abstract class BaseDownloadObject implements DownloadObject {
  uuid: string;
  title: string;
  type: "track" | "album" | "playlist";
  bitrate: TrackFormat;
  size: number;
  progress = 0;
  progressNext = 0;
  downloaded = 0;
  failed = 0;
  errors: any[] = [];
  files: any[] = [];
  isCanceled = false;
  extrasPath?: string;

  constructor(
    uuid: string,
    title: string,
    type: "track" | "album" | "playlist",
    bitrate: TrackFormat,
    size: number
  ) {
    this.uuid = uuid;
    this.title = title;
    this.type = type;
    this.bitrate = bitrate;
    this.size = size;
  }

  updateProgress(listener: Listener) {
    this.progress = this.progressNext;
    listener.send("progress", {
      uuid: this.uuid,
      progress: this.progress,
      downloaded: this.downloaded,
      failed: this.failed,
    });
  }

  completeTrackProgress(listener: Listener) {
    this.downloaded += 1;
    this.progressNext = (this.downloaded / this.size) * 100;
    this.updateProgress(listener);
  }

  cancel() {
    this.isCanceled = true;
  }
}