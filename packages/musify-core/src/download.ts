import type {
  AuthContext,
  DownloadOptions,
  DownloadResult,
  DownloadTrack,
  DownloadObject,
  Listener,
  Progress,
  ProxyOptions,
} from "./types";
import { TrackFormat } from "./types";
import { getStreamUrls, FORMAT_NAME_MAP, FORMAT_SIZE_KEY } from "./stream";
import { generateBlowfishKey, decryptFile } from "./crypto";
import {
  ensureMusicDirectory,
  generateSafeFileName,
  createOutputFile,
  createTempEncFile,
  publishToMusicLibrary,
  deleteIfExists,
  openReadHandle,
  openWriteHandle,
  closeHandles,
} from "./storage";
import { Single, Collection } from "./download-objects";
import { wrapWithProxy } from "shared";

const USER_AGENT = "Deezer/5.30.230 (Android 13; SM-G991B)";

/**
 * Helper para extraer opciones de proxy de DownloadOptions
 */
function getProxyOptions(options: DownloadOptions): ProxyOptions {
  return {
    useProxy: options.useProxy ?? true,
    extraProxy: undefined, // se puede extender en el futuro
  };
}

/**
 * Orquestador principal de descarga (lógica deemix Downloader.start/download)
 */
export async function downloadTrack(
  trackId: number,
  options: DownloadOptions
): Promise<DownloadResult> {
  const { arl, format = TrackFormat.MP3_320, onProgress, signal } = options;
  const proxyOptions = getProxyOptions(options);

  // 1. Auth
  const { login } = await import("./auth");
  const auth = await login(arl, proxyOptions);

  // 2. Metadata
  const { getTrackData, getAlbumInfo } = await import("./metadata");
  const track = await getTrackData(auth, trackId, proxyOptions);

  // Verificar que el track tiene MD5 (está codificado)
  if (!track.MD5_ORIGIN || track.MD5_ORIGIN === "0") {
    // Intentar fallback
    if (track.FALLBACK?.SNG_ID) {
      const fallbackTrack = await getTrackData(auth, track.FALLBACK.SNG_ID, proxyOptions);
      return downloadTrack(fallbackTrack.SNG_ID, options);
    }
    throw new Error("Track no disponible (sin MD5)");
  }

  // 3. Stream URLs
  const sources = await getStreamUrls(auth, track, format, proxyOptions);

  // 4. Blowfish key
  const key = await generateBlowfishKey(track.SNG_ID);

  // 5. Preparar archivos
  const musicDir = await ensureMusicDirectory();
  const extension = format === TrackFormat.FLAC ? ".flac" : ".mp3";
  const fileName = generateSafeFileName(track.ART_NAME, track.SNG_TITLE, track.SNG_ID, extension);
  const outputFile = await createOutputFile(musicDir, fileName);
  const tempFile = await createTempEncFile(track.SNG_ID);

  // 6. Descargar y descifrar (probar CDNs en orden hasta que una funcione)
  let lastError: Error | null = null;

  for (const source of sources) {
    if (signal?.aborted) throw new Error("Descarga cancelada");

    try {
      await downloadAndDecrypt(source.url, tempFile, outputFile, key, track, auth.cookies, onProgress, signal, proxyOptions);
      
      // 7. Publicar en Music Library
      const filePath = await publishToMusicLibrary(outputFile.uri);
      
      // Limpiar temp
      await deleteIfExists(tempFile);

      return {
        id: String(track.SNG_ID),
        title: track.SNG_TITLE,
        artist: track.ART_NAME,
        filePath,
        format,
      };
    } catch (error) {
      lastError = error instanceof Error ? error : new Error(String(error));
      console.warn(`CDN falló (${source.url}):`, lastError.message);
      await deleteIfExists(tempFile);
      // Recrear temp para siguiente intento
      await tempFile.create({ overwrite: true });
      continue;
    }
  }

  // Limpiar output si todo falló
  await deleteIfExists(outputFile);
  await deleteIfExists(tempFile);

  throw lastError || new Error("Todas las CDNs fallaron");
}

/**
 * Descarga un álbum
 */
export async function downloadAlbum(
  albumId: number,
  options: DownloadOptions
): Promise<DownloadResult[]> {
  const { arl, format = TrackFormat.MP3_320, onProgress, signal } = options;
  const proxyOptions = getProxyOptions(options);

  const { login } = await import("./auth");
  const auth = await login(arl, proxyOptions);

  const { getAlbumTracks } = await import("./metadata");
  const tracks = await getAlbumTracks(auth, albumId, proxyOptions);

  const results: DownloadResult[] = [];

  for (const track of tracks) {
    if (signal?.aborted) throw new Error("Descarga cancelada");

    try {
      const result = await downloadTrack(track.SNG_ID, { ...options, format, onProgress, signal });
      results.push(result);
    } catch (error) {
      console.error(`Error descargando track ${track.SNG_ID}:`, error);
      // Continuar con siguiente track
    }
  }

  return results;
}

/**
 * Descarga una playlist
 */
export async function downloadPlaylist(
  playlistId: number,
  options: DownloadOptions
): Promise<DownloadResult[]> {
  const { arl, format = TrackFormat.MP3_320, onProgress, signal } = options;
  const proxyOptions = getProxyOptions(options);

  const { login } = await import("./auth");
  const auth = await login(arl, proxyOptions);

  const { getPlaylistTracks } = await import("./metadata");
  const tracks = await getPlaylistTracks(auth, playlistId, proxyOptions);

  const results: DownloadResult[] = [];

  for (const track of tracks) {
    if (signal?.aborted) throw new Error("Descarga cancelada");

    try {
      const result = await downloadTrack(track.SNG_ID, { ...options, format, onProgress, signal });
      results.push(result);
    } catch (error) {
      console.error(`Error descargando track ${track.SNG_ID}:`, error);
    }
  }

  return results;
}

/**
 * Descarga y descifra un track desde una CDN (deemix streamTrack logic adaptado a Expo)
 */
async function downloadAndDecrypt(
  url: string,
  tempFile: any,
  outputFile: any,
  key: string,
  track: DownloadTrack,
  cookies: Map<string, string>,
  onProgress?: (progress: Progress) => void,
  signal?: AbortSignal,
  proxyOptions: ProxyOptions = { useProxy: true }
): Promise<void> {
  // Descargar archivo cifrado - aplicar proxy si está habilitado
  const response = await fetchWithCookies(url, cookies, proxyOptions);

  if (!response.ok) {
    throw new Error(`CDN responded ${response.status}`);
  }

  const contentLength = response.headers.get("content-length");
  const totalSize = contentLength ? parseInt(contentLength, 10) : 0;

  // Descargar a temp file
  const writer = tempFile.open({ mode: "write" });
  let downloaded = 0;

  const reader = response.body?.getReader();
  if (!reader) throw new Error("No readable stream");

  try {
    while (true) {
      if (signal?.aborted) throw new Error("Descarga cancelada");

      const { done, value } = await reader.read();
      if (done) break;

      await writer.write(value);
      downloaded += value.length;

      if (onProgress && totalSize > 0) {
        onProgress({
          phase: "downloading",
          percent: (downloaded / totalSize) * 100,
          downloaded,
          total: totalSize,
        });
      }
    }
  } finally {
    reader.releaseLock();
    writer.close();
  }

  // Verificar tamaño
  const tempSize = tempFile.size || downloaded;
  if (!tempSize || tempSize === 0) {
    throw new Error("Archivo descargado vacío");
  }

  // Descifrar
  const sourceHandle = openReadHandle(tempFile);
  const destHandle = openWriteHandle(outputFile);

  try {
    await decryptFile(
      {
        readBytes: (size: number) => {
          const bytes = sourceHandle.readBytes(size);
          return new Uint8Array(bytes);
        },
      },
      {
        writeBytes: (data: Uint8Array) => {
          destHandle.writeBytes(data);
        },
      },
      tempSize,
      key,
      (progress) => {
        onProgress?.({
          phase: "decrypting",
          progress,
        });
      }
    );
  } finally {
    closeHandles(sourceHandle, destHandle);
  }
}

/**
 * Fetch con cookies (para CDN) - soporta proxy opcional
 */
async function fetchWithCookies(url: string, cookies: Map<string, string>, proxyOptions: ProxyOptions = { useProxy: true }): Promise<Response> {
  const { useProxy, extraProxy } = proxyOptions;
  const applyProxy = (url: string) => (useProxy ? wrapWithProxy(url, extraProxy) : url);
  
  const headers = new Headers();
  headers.set("User-Agent", USER_AGENT);
  headers.set("Cookie", [...cookies].map(([k, v]) => `${k}=${v}`).join("; "));

  // Determinar si es URL móvil o desktop para UA
  if (url.includes("/mobile/")) {
    headers.set("User-Agent", "Deezer/5.30.230 (Android 13; SM-G991B)");
  }

  return fetch(applyProxy(url), { headers });
}