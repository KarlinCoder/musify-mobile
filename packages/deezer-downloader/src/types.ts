/**
 * Tipos públicos de deezer-downloader
 * Compatibles con Hermes JS (React Native)
 */

export type DownloadPhase = "downloading" | "decrypting" | "completed";

export interface Progress {
  phase: DownloadPhase;
  /** % de la fase de descarga (0-100), escala independiente del descifrado. Solo en fase 'downloading'. */
  percent?: number;
  /** % de la fase de descifrado (0-100), escala independiente de la descarga. Solo en fase 'decrypting'. */
  progress?: number;
  downloaded?: number;
  total?: number;
}

export interface DownloadOptions {
  /** ARL de autenticación de Deezer */
  arl: string;
  /** Si usar proxy para evitar GEO blocks (default: true) */
  useProxy?: boolean;
  /** Callback de progreso */
  onProgress?: (progress: Progress) => void;
  /** Señal de abort para cancelar */
  signal?: AbortSignal;
  /** Contexto de la descarga para organizar carpetas */
  context?: {
    type: "song" | "album" | "playlist";
    /** Nombre del álbum o playlist (opcional para 'song') */
    containerName?: string;
  };
}

export interface DownloadResult {
  id: string;
  title: string;
  artist: string;
  filePath: string;
}

export interface TrackMetadata {
  SNG_ID: string | number;
  SNG_TITLE: string;
  ART_NAME: string;
  MD5_ORIGIN: string;
  TRACK_TOKEN: string;
  FILESIZE_MP3_128: number;
  FALLBACK?: { SNG_ID: string | number };
  /** Álbum del track (para organizar descargas) */
  ALB_ID?: string | number;
  ALB_TITLE?: string;
}

export interface AuthData {
  jwt: string;
  licenseToken: string;
  userId: string | number;
}

export interface StreamSource {
  url: string;
}

export interface MediaResponse {
  data: Array<{
    media: Array<{
      sources: StreamSource[];
    }>;
  }>;
}