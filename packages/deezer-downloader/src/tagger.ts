/**
 * ID3 Tagger para archivos MP3 descargados de Deezer
 * - Metadatos: deezer-gw (`deezer.pageTrack` + `deezer.pageAlbum`, ARL + proxy)
 * - Letras: Musixmatch vía musify-musicxmatch
 * - Portada: CDN de Deezer (opcionalmente envuelta por el proxy de Musify)
 *
 * Sustituye al anterior cliente GraphQL (pipe.deezer.com vía fetch global),
 * que se colgaba y hacía que `applyTags` fallara en silencio: el archivo se
 * completaba sin tags.
 */

import { Buffer } from "buffer";
import { ID3Writer } from "browser-id3-writer";
import {
  buildPictureCdnUrl,
  createDeezerGwClient,
  type GwAlbumDetails,
  type GwTrack,
} from "deezer-gw";
import {
  MusicxmatchClient,
  type TrackMetadata as LyricsTrackMetadata,
  signUrl,
  DEFAULT_CLIENT_KEY,
} from "musify-musicxmatch";
import { wrapWithProxy, type ProxyOptions } from "shared";
import { File, FileMode } from "expo-file-system";

/** Opciones de `applyTags`. */
export interface TagOptions {
  /** Enruta las peticiones de metadatos y portada por el proxy de Musify. */
  proxy?: ProxyOptions;
  /** Timeout (ms) por request de gw-light. Por defecto 60 s. */
  timeoutMs?: number;
}

/**
 * Obtiene la metadata que el tagger necesita vía deezer-gw:
 * `deezer.pageTrack` (canción) + `deezer.pageAlbum` (álbum, opcional: si no
 * se resuelve, los frames del álbum quedan vacíos pero el taggeado sigue).
 */
async function fetchTagMetadata(
  trackId: string | number,
  arl: string,
  options?: TagOptions,
): Promise<{ track: GwTrack; album?: GwAlbumDetails }> {
  console.log(
    `🏷️ [tagger] Obteniendo metadatos vía deezer-gw para track ${trackId}...`,
  );

  const gw = createDeezerGwClient({
    arl,
    proxy: options?.proxy,
    timeoutMs: options?.timeoutMs,
    showLogs: false,
  });

  const trackPage = await gw.pageTrack({ SNG_ID: String(trackId) });
  const track = trackPage.DATA;
  if (!track?.SNG_ID) {
    throw new Error(`No se encontró track con ID ${trackId} en gw-light`);
  }

  let album: GwAlbumDetails | undefined;
  try {
    album = (await gw.pageAlbum({ ALB_ID: track.ALB_ID })).DATA;
  } catch (albumError) {
    console.warn(
      `⚠️ [tagger] No se pudo obtener el álbum ${track.ALB_ID} (prosigue sin metadatos de álbum):`,
      albumError instanceof Error ? albumError.message : String(albumError),
    );
  }

  console.log(
    `✅ [tagger] Metadatos obtenidos: "${track.SNG_TITLE}" - ${track.ALB_TITLE}`,
  );
  return { track, album };
}

/** Nombres de todos los contribuyentes de la canción (roles + par directo). */
function trackContributors(track: GwTrack): string[] {
  const names = new Set<string>();

  // Preferir ARTISTS (array de objetos con ID y nombre individual) si existe,
  // ya que ART_NAME puede venir como "Broiler feat. Imagine Dragons" duplicando
  // lo que ya está en ARTISTS/SNG_CONTRIBUTORS.
  if (track.ARTISTS?.length) {
    for (const artist of track.ARTISTS) {
      if (artist.ART_NAME) names.add(artist.ART_NAME);
    }
  } else if (track.ART_NAME) {
    // Fallback: dividir ART_NAME por separadores comunes para evitar
    // "Broiler feat. Imagine Dragons" como un solo string
    const parts = track.ART_NAME
      .split(/\s+feat\.\s+|\s+\&\s+|,\s+/i)
      .map((p) => p.trim())
      .filter(Boolean);
    for (const part of parts) names.add(part);
  }

  // Añadir contribuyentes por rol (compositores, productores, etc.) sin duplicar
  for (const list of Object.values(track.SNG_CONTRIBUTORS ?? {})) {
    for (const name of list) {
      if (name) names.add(name);
    }
  }

  return [...names];
}

/** Convierte la metadata gw a lo que Musixmatch espera. */
function toLyricsMetadata(
  track: GwTrack,
  album?: GwAlbumDetails,
): LyricsTrackMetadata {
  const contributors = trackContributors(track);
  const releaseDate = album?.DIGITAL_RELEASE_DATE || null;

  return {
    id: track.SNG_ID,
    title: track.SNG_TITLE || "",
    duration: Number(track.DURATION) || null,
    releaseDate,
    explicit: track.EXPLICIT_TRACK_CONTENT?.EXPLICIT_LYRICS_STATUS === 1,
    contributors,
    artist: { name: track.ART_NAME || null },
    album: {
      id: track.ALB_ID,
      title: track.ALB_TITLE || null,
      releaseDate,
    },
    isrc: track.ISRC || null,
  };
}

/**
 * Descarga la portada del álbum desde el CDN de Deezer (1000×1000, segmento
 * `cover`: el segmento `album` devuelve 403). Si el proxy está activo, la
 * URL va envuelta por el proxy de Musify.
 */
async function fetchCoverArt(
  md5: string | undefined,
  proxy?: ProxyOptions,
): Promise<ArrayBuffer | null> {
  const cdnUrl = buildPictureCdnUrl(md5 ? { md5, type: "album" } : undefined, 1000);
  if (!cdnUrl) return null;
  const target = proxy?.wrapRequests
    ? wrapWithProxy(cdnUrl, proxy.extraProxy)
    : cdnUrl;

  try {
    const response = await fetch(target);
    if (!response.ok) return null;
    return await response.arrayBuffer();
  } catch {
    return null;
  }
}

/** Año y fecha (DDMM) a partir de una fecha `YYYY-MM-DD...`. */
function writeDateFrames(
  writer: InstanceType<typeof ID3Writer>,
  date: string | undefined,
): void {
  if (!date) return;
  const year = date.slice(0, 4);
  if (year.length === 4) writer.setFrame("TYER", Number(year));
  if (date.length >= 8) {
    const day = date.substring(6, 8);
    const month = date.substring(4, 6);
    writer.setFrame("TDAT", day + month);
  }
}

/**
 * Aplica tags ID3 al archivo MP3 descargado
 */
export async function applyTags(
  filePath: string,
  trackId: string | number,
  arl: string,
  options?: TagOptions,
): Promise<void> {
  console.log(`🏷️ [tagger] ========== APLICANDO TAGS ID3 =========`);
  console.log(`🏷️ [tagger] Archivo: ${filePath}`);

  // 1. Metadatos vía deezer-gw (pageTrack + pageAlbum)
  const { track, album } = await fetchTagMetadata(trackId, arl, options);

  // 2. Obtener letras via musify-musicxmatch (Musixmatch)
  let lyrics:
    | {
        text: string;
        synced: { line: string; milliseconds: number }[] | null;
        copyright: string | null;
      }
    | null = null;
  try {
    console.log(`🎵 [tagger] Buscando letras en Musixmatch via musify-musicxmatch...`);
    const lyricsTrackMeta = toLyricsMetadata(track, album);
    const mxm = new MusicxmatchClient({
      timeoutMs: 20000,
      clientKey: DEFAULT_CLIENT_KEY,
      fetch: options?.proxy?.wrapRequests
        ? async (input: RequestInfo | URL, init?: RequestInit) => {
            let url = typeof input === "string" ? input : input.toString();
            // Workaround para el bug de proxy: /search* → /%73earch*
            if (url.includes("/search")) {
              url = url.replace(/\/search(?=$|[/?])/, "/%73earch");
              // Re-firmar después del rewrite
              url = signUrl(url);
            }
            return fetch(wrapWithProxy(url, options.proxy?.extraProxy), init);
          }
        : undefined,
    });
    const result = await mxm.find(lyricsTrackMeta);
    lyrics = {
      text: result.text,
      synced: result.synced
        ? result.synced.map((s) => ({ line: s.line, milliseconds: s.milliseconds }))
        : null,
      copyright: result.copyright,
    };
    console.log(`✅ [tagger] Letras obtenidas (sync: ${lyrics.synced ? "sí" : "no"})`);
  } catch (lyricsError) {
    console.warn(
      `⚠️ [tagger] No se pudieron obtener letras de Musixmatch:`,
      lyricsError instanceof Error ? lyricsError.message : String(lyricsError),
    );
  }

  // 3. Leer archivo actual
  const mp3File = new File(filePath);
  const arrayBuffer = await mp3File.arrayBuffer();
  const writer = new ID3Writer(arrayBuffer);

  // 4. Mapear metadatos a frames ID3

  // Título
  if (track.SNG_TITLE) {
    writer.setFrame("TIT2", track.SNG_TITLE);
  }

  // Artistas (ART_NAME es la línea principal "X feat. Y"; los contribuyentes
  // la amplían con los nombres sueltos por rol)
  const allArtists = trackContributors(track);
  if (allArtists.length > 0) {
    // browser-id3-writer une TPE1 con "/" por defecto; pasamos array de 1
    // elemento ya unido con ", " para forzar el separador correcto
    const artistsString = allArtists.join(", ");
    writer.setFrame("TPE1", [artistsString]);

    // Tag ARTISTS para soporte multi-artista
    writer.setFrame("TXXX", {
      description: "ARTISTS",
      value: artistsString,
    });
  }

  // Álbum
  if (track.ALB_TITLE) {
    writer.setFrame("TALB", track.ALB_TITLE);
  }

  // Artista del álbum
  if (album?.ART_NAME) {
    writer.setFrame("TPE2", album.ART_NAME);
  }

  // Número de pista y disco
  if (track.TRACK_NUMBER) {
    writer.setFrame("TRCK", track.TRACK_NUMBER);
  }
  if (track.DISK_NUMBER) {
    writer.setFrame("TPOS", track.DISK_NUMBER);
  }

  // Año / fecha (del álbum si está, si no de la canción)
  writeDateFrames(writer, album?.DIGITAL_RELEASE_DATE ?? track.DATE_START_PREMIUM);

  // Duración en milisegundos
  const durationSec = Number(track.DURATION);
  if (durationSec > 0) {
    writer.setFrame("TLEN", durationSec * 1000);
  }

  // Label
  if (album?.LABEL_NAME) {
    writer.setFrame("TPUB", album.LABEL_NAME);
  }

  // ISRC
  if (track.ISRC) {
    writer.setFrame("TSRC", track.ISRC);
  }

  // Copyright (del álbum o de las letras)
  if (album?.COPYRIGHT) {
    writer.setFrame("TCOP", album.COPYRIGHT);
  } else if (lyrics?.copyright) {
    writer.setFrame("TCOP", lyrics.copyright);
  }

  // Explícito
  const isExplicit = track.EXPLICIT_TRACK_CONTENT?.EXPLICIT_LYRICS_STATUS === 1;
  writer.setFrame("TXXX", {
    description: "ITUNESADVISORY",
    value: isExplicit ? "1" : "0",
  });

  // Gain (ReplayGain)
  if (track.GAIN) {
    writer.setFrame("TXXX", {
      description: "REPLAYGAIN_TRACK_GAIN",
      value: track.GAIN.toString(),
    });
  }

  // Letras no sincronizadas (USLT) - desde Musixmatch via musify-musicxmatch
  if (lyrics?.text) {
    writer.setFrame("USLT", {
      description: "",
      lyrics: lyrics.text,
      language: "XXX",
    });
  }

  // Letras sincronizadas (SYLT) - formato LRC desde Musixmatch
  if (lyrics?.synced?.length) {
    const syncedLyrics = lyrics.synced
      .filter((line) => line.line && line.milliseconds !== null)
      .map((line) => [line.line, line.milliseconds] as [string, number]);

    if (syncedLyrics.length > 0) {
      writer.setFrame("SYLT", {
        type: 1, // 1 = letras sincronizadas (Lyrics)
        text: syncedLyrics,
        timestampFormat: 2, // 2 = milisegundos
        language: "XXX",
      });
    }
  }

  // Compositores (rol COMPOSER en SNG_CONTRIBUTORS, si viene)
  const composers = track.SNG_CONTRIBUTORS?.["COMPOSER"] ?? [];
  if (composers.length > 0) {
    writer.setFrame("TCOM", composers);
  }

  // Portada del álbum (APIC)
  if (track.ALB_PICTURE) {
    console.log(`🏷️ [tagger] Descargando portada (md5: ${track.ALB_PICTURE})...`);
    const coverBuffer = await fetchCoverArt(track.ALB_PICTURE, options?.proxy);
    if (coverBuffer) {
      writer.setFrame("APIC", {
        type: 3, // 3 = portada frontal
        data: coverBuffer,
        description: "cover",
        useUnicodeEncoding: true,
      });
      console.log(`✅ [tagger] Portada embebida (${coverBuffer.byteLength} bytes)`);
    } else {
      console.warn(`⚠️ [tagger] Portada no disponible; se omite el frame APIC`);
    }
  }

  // Tags de origen Deezer
  writer.setFrame("TXXX", {
    description: "SOURCE",
    value: "Deezer",
  });
  writer.setFrame("TXXX", {
    description: "SOURCEID",
    value: String(track.SNG_ID),
  });

  // 5. Generar buffer final y escribir archivo
  console.log(`🏷️ [tagger] Generando archivo con tags...`);
  let taggedBuffer = Buffer.from(writer.addTag());

  // Limpiar tag ID3v1 residual si existe
  if (taggedBuffer.slice(-128, -125).toString() === "TAG") {
    taggedBuffer = taggedBuffer.slice(0, -128);
  }

  // Escribir archivo final (FileHandle.writeBytes: bridge nativo directo)
  const handle = mp3File.open(FileMode.WriteOnly);
  handle.writeBytes(new Uint8Array(taggedBuffer));
  handle.close();

  // Verificación post-escritura
  const verifyFile = new File(filePath);
  const verifyBytes = new Uint8Array(await verifyFile.slice(0, 3).arrayBuffer());
  const headerStr = String.fromCharCode(...verifyBytes);

  if (headerStr !== "ID3") {
    console.error(
      `❌ [tagger] ERROR DE VERIFICACIÓN: El archivo guardado no comienza con 'ID3' (se obtuvo '${headerStr}').`,
    );
  } else {
    console.log(
      `✅ [tagger] Tags aplicados y verificados correctamente ('ID3' header presente, tamaño final: ${verifyFile.size ?? "desconocido"} bytes)`,
    );
  }
  console.log(`🏷️ [tagger] =========================================`);
}

export default applyTags;
