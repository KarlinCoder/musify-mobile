import type { FileHandle } from "expo-file-system";

/** Formatos de audio Deezer */
export enum TrackFormat {
  MP3_128 = 1,
  MP3_320 = 3,
  FLAC = 9,
}

/** Extensiones por formato */
export const FORMAT_EXTENSION: Record<TrackFormat, string> = {
  [TrackFormat.MP3_128]: ".mp3",
  [TrackFormat.MP3_320]: ".mp3",
  [TrackFormat.FLAC]: ".flac",
};

/** Nombres de formato para la API media.deezer.com */
export const FORMAT_NAME: Record<TrackFormat, string> = {
  [TrackFormat.MP3_128]: "MP3_128",
  [TrackFormat.MP3_320]: "MP3_320",
  [TrackFormat.FLAC]: "FLAC",
};

/** Claves de tamaño en la respuesta de track */
export const FORMAT_SIZE_KEY: Record<TrackFormat, string> = {
  [TrackFormat.MP3_128]: "FILESIZE_MP3_128",
  [TrackFormat.MP3_320]: "FILESIZE_MP3_320",
  [TrackFormat.FLAC]: "FILESIZE_FLAC",
};

/** Opciones de proxy */
export interface ProxyOptions {
  useProxy: boolean;
  extraProxy?: string;
}

/** Opciones de descarga */
export interface DownloadOptions {
  arl: string;
  format?: TrackFormat;
  onProgress?: (progress: Progress) => void;
  signal?: AbortSignal;
  useProxy?: boolean;
}

/** Fases de descarga */
export type DownloadPhase = "downloading" | "decrypting" | "completed";

/** Progreso de descarga/descifrado */
export interface Progress {
  phase: DownloadPhase;
  percent?: number; // 0-100 (downloading)
  progress?: number; // 0-100 (decrypting)
  downloaded?: number;
  total?: number;
}

/** Resultado de descarga */
export interface DownloadResult {
  id: string;
  title: string;
  artist: string;
  filePath: string;
  format: TrackFormat;
}

/** Track simplificado para descarga */
export interface DownloadTrack {
  SNG_ID: number;
  SNG_TITLE: string;
  ART_NAME: string;
  ART_ID: number;
  ALB_ID: number;
  ALB_TITLE: string;
  ALB_PICTURE: string;
  MD5_ORIGIN: string;
  TRACK_TOKEN: string;
  FALLBACK?: { SNG_ID: number };
  FILESIZE_MP3_128?: number;
  FILESIZE_MP3_320?: number;
  FILESIZE_FLAC?: number;
  MEDIA_VERSION?: number;
  DURATION?: number;
  ISRC?: string;
}

/** Album simplificado */
export interface DownloadAlbum {
  ALB_ID: number;
  ALB_TITLE: string;
  ART_ID: number;
  ART_NAME: string;
  ALB_PICTURE: string;
  SONGS?: { data: DownloadTrack[] };
}

/** Playlist simplificada */
export interface DownloadPlaylist {
  PLAYLIST_ID: number;
  TITLE: string;
  DESCRIPTION: string;
  PICTURE: string;
  tracks?: { data: DownloadTrack[] };
}

/** Respuesta de stream (media.deezer.com) */
export interface StreamResponse {
  data: Array<{
    media: Array<{
      sources: Array<{
        url: string;
        format: string;
        cipher: string;
      }>;
    }>;
  }>;
}

/** Contexto de autenticación */
export interface AuthContext {
  apiToken: string;
  licenseToken: string;
  cookies: Map<string, string>;
}

/** Objeto de descarga genérico */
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

/** Listener para eventos de progreso */
export interface Listener {
  send(event: string, data: any): void;
}