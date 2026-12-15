import type { AuthContext, DownloadTrack, StreamResponse, ProxyOptions } from "./types";
import { TrackFormat } from "./types";
import { wrapWithProxy } from "shared";

const MEDIA_ENDPOINT = "https://media.deezer.com/v1/get_url";
const USER_AGENT = "Deezer/5.30.230 (Android 13; SM-G991B)";

/**
 * Obtiene URLs de stream para un track (deemix style: media.deezer.com/v1/get_url)
 */
export async function getStreamUrls(
  auth: AuthContext,
  track: DownloadTrack,
  format: TrackFormat = TrackFormat.MP3_320,
  options: ProxyOptions = { useProxy: true }
): Promise<StreamResponse["data"][0]["media"][0]["sources"]> {
  const { useProxy, extraProxy } = options;
  const applyProxy = (url: string) => (useProxy ? wrapWithProxy(url, extraProxy) : url);

  // Seleccionar formato disponible (fallback a MP3_128 si el solicitado no existe)
  const formatSizeKey = FORMAT_SIZE_KEY[format];
  const hasRequestedFormat = track[formatSizeKey as keyof DownloadTrack];
  const selectedFormat = hasRequestedFormat ? format : TrackFormat.MP3_128;

  const formatName = FORMAT_NAME_MAP[selectedFormat];

  const body = {
    license_token: auth.licenseToken,
    media: [
      {
        type: "FULL",
        formats: [{ cipher: "BF_CBC_STRIPE", format: formatName }],
      },
    ],
    track_tokens: [track.TRACK_TOKEN],
  };

  const response = await fetch(applyProxy(MEDIA_ENDPOINT), {
    method: "POST",
    headers: {
      "Content-Type": "application/json",
      "User-Agent": USER_AGENT,
      Cookie: [...auth.cookies].map(([k, v]) => `${k}=${v}`).join("; "),
    },
    body: JSON.stringify(body),
  });

  if (!response.ok) {
    throw new Error(`media.deezer.com responded ${response.status}`);
  }

  const data = (await response.json()) as StreamResponse;

  if (!data.data?.[0]?.media?.[0]?.sources?.length) {
    throw new Error("No se obtuvieron URLs de stream");
  }

  return data.data[0].media[0].sources;
}

/**
 * Genera URL de stream cifrada (deemix generateStreamURL)
 * Usado para URLs móviles /media/
 */
export function generateStreamURL(
  sngId: number,
  md5: string,
  mediaVersion: number,
  format: TrackFormat
): string {
  const urlPart = generateStreamPath(sngId, md5, mediaVersion, format);
  return `https://cdns-proxy-${md5[0]}.dzcdn.net/api/1/${urlPart}`;
}

/**
 * Genera URL de stream móvil cifrada (deemix generateCryptedStreamURL)
 */
export function generateCryptedStreamURL(
  sngId: number,
  md5: string,
  mediaVersion: number,
  format: TrackFormat
): string {
  const urlPart = generateStreamPath(sngId, md5, mediaVersion, format);
  return `https://e-cdns-proxy-${md5[0]}.dzcdn.net/mobile/1/${urlPart}`;
}

/**
 * Genera la parte cifrada de la URL (deemix generateStreamPath)
 */
function generateStreamPath(
  sngId: number,
  md5: string,
  mediaVersion: number,
  format: TrackFormat
): string {
  let urlPart = `${md5}¤${format}¤${sngId}¤${mediaVersion}`;
  const md5val = _md5(urlPart);
  let step2 = `${md5val}¤${urlPart}¤`;
  step2 += ".".repeat(16 - (step2.length % 16));
  urlPart = _ecbCrypt("jo6aey6haid2Teih", step2);
  return urlPart;
}

/**
 * MD5 hash (deemix _md5) - usar crypto.md5Async en runtime
 */
function _md5(data: string, type: "binary" | "hex" = "binary"): string {
  throw new Error("Usar crypto.md5Async desde crypto.ts");
}

/**
 * ECB encrypt (deemix _ecbCrypt) - usar implementación en runtime
 */
function _ecbCrypt(key: string, data: string): string {
  throw new Error("Usar implementación ECB en runtime");
}

/**
 * Claves de formato para media.deezer.com
 */
export const FORMAT_NAME_MAP: Record<TrackFormat, string> = {
  [TrackFormat.MP3_128]: "MP3_128",
  [TrackFormat.MP3_320]: "MP3_320",
  [TrackFormat.FLAC]: "FLAC",
};

/**
 * Claves de tamaño en track data
 */
export const FORMAT_SIZE_KEY: Record<TrackFormat, string> = {
  [TrackFormat.MP3_128]: "FILESIZE_MP3_128",
  [TrackFormat.MP3_320]: "FILESIZE_MP3_320",
  [TrackFormat.FLAC]: "FILESIZE_FLAC",
};