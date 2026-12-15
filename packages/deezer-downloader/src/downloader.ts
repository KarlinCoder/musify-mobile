/**
 * Orquestador principal de descarga
 * Flujo: auth → metadata → stream URLs → CDN selection → download → decrypt → publish
 */

import { Buffer } from "buffer";
import { Directory, File, FileMode, Paths } from "expo-file-system";
import { Album, Asset, requestPermissionsAsync } from "expo-media-library";
import { wrapWithProxy } from "shared";

import { authenticate, fetchTrackMetadata } from "./auth";
import { getStreamUrls } from "./stream";
import { selectBestCdn, updateLastGoodHost } from "./cdn";
import { generateBlowfishKey, decryptStreamGenerator } from "./decryption";
import { applyTags } from "./tagger";
import { UA_DESKTOP, UA_MOBILE, ALBUM_NAME, READ_BYTES } from "./http";
import {
  DownloadOptions,
  DownloadResult,
  Progress,
  TrackMetadata,
  StreamSource,
} from "./types";

/**
 * Publica el audio en la biblioteca de Android dentro de una estructura de carpetas
 * Devuelve la URI final del asset (file:///storage/...)
 */
async function publishToMusicLibrary(
  uri: string,
  folderName: string,
): Promise<string> {
  console.log("📂 [publish] ========== PUBLICANDO EN MEDIA LIBRARY ==========");
  console.log("📂 [publish] URI origen:", uri);
  console.log("📂 [publish] Carpeta destino:", folderName);
  console.log("📂 [publish] Solicitando permisos de almacenamiento...");

  const perm = await requestPermissionsAsync(true);
  console.log("📂 [publish] Permisos:", perm);

  if (!perm.granted) {
    throw new Error("Permisos de almacenamiento denegados");
  }

  console.log(`📂 [publish] Buscando/creando álbum "${folderName}"...`);
  const album = await Album.get(folderName);

  if (album) {
    console.log("📂 [publish] Álbum existe, añadiendo asset...");
    const asset = await Asset.create(uri, album);
    const finalUri = asset.getUri();
    console.log("📂 [publish] Asset creado en álbum existente:", finalUri);
    return finalUri;
  }

  console.log(`📂 [publish] Creando nuevo álbum "${folderName}" y añadiendo asset...`);
  const asset = await Asset.create(uri);
  await Album.create(folderName, [asset], true);
  const finalUri = asset.getUri();
  console.log("📂 [publish] Álbum creado y asset añadido:", finalUri);
  return finalUri;
}

/**
 * Sanitiza nombre de archivo para MediaStore (evita caracteres problemáticos)
 */
function sanitizeFileName(name: string): string {
  const sanitized = name
    .replace(/[!"#$%&'*+,\/:;<=>?@\[\\\]\^`{|}~]+/g, " ")
    .replace(/\s+/g, " ")
    .trim();
  if (sanitized !== name) {
    console.log(`📝 [download] Nombre sanitizado: "${name}" → "${sanitized}"`);
  }
  return sanitized;
}

/**
 * Descarga un track por ID
 */
export async function downloadTrack(
  trackId: string | number,
  opts: DownloadOptions,
): Promise<DownloadResult> {
  const useProxy = opts.useProxy ?? true;
  const { arl, onProgress, signal } = opts;

  console.log(`🚀 [download] ========== INICIANDO DESCARGA =========`);
  console.log(`🚀 [download] Track ID: ${trackId}`);
  console.log(`🚀 [download] useProxy: ${useProxy} (TODO por proxy)`);
  console.log(
    `🚀 [download] ARL: ${arl.slice(0, 10)}...${arl.slice(-4)} (${arl.length} chars)`,
  );

  // 1. Autenticación + license_token (gw-light: CON proxy)
  console.log(
    "🔐 [download] ----- Paso 1/5: AUTENTICACIÓN (gw-light CON proxy) -----",
  );
  const { licenseToken } = await authenticate(arl, true);

  // 2. Metadata del track (via deezer-gw pageTrack) (gw-light: CON proxy)
  console.log(
    "🎵 [download] ----- Paso 2/5: METADATA (gw-light CON proxy) -----",
  );
  const track = await fetchTrackMetadata(arl, trackId, true);
  console.log(`🎵 [download] Track: "${track.SNG_TITLE}" - ${track.ART_NAME}`);
  console.log(
    `🎵 [download] SNG_ID: ${track.SNG_ID} | TRACK_TOKEN: ${track.TRACK_TOKEN?.slice(0, 20)}...`,
  );
  console.log(
    `🎵 [download] FILESIZE_MP3_128: ${track.FILESIZE_MP3_128} bytes`,
  );

  // 3. URLs de streaming (forzando MP3_128)
  console.log("📡 [download] ----- Paso 3/5: STREAM URLs -----");
  const sources = await getStreamUrls(
    licenseToken,
    track.TRACK_TOKEN,
    useProxy,
  );

  // 4. Selección de mejor CDN
  console.log("🔍 [download] ----- Paso 4/5: SELECCIÓN CDN -----");
  const orderedSources = await selectBestCdn(sources, useProxy);

  // 5. Descarga + descifrado + publicación (desacoplado: primero .enc, luego .mp3)
  console.log(
    "⬇️ [download] ----- Paso 5/5: DESCARGA → DESCIFRADO → PUBLICACIÓN -----",
  );

  // Directorio final (document/music) y carpeta temporal (document/music/temp).
  // El .enc y el .mp3 descifrado viven en temp/ durante la corrida; al terminar
  // se mueve el .mp3 a la raíz de music/. Usar temp/ (y no Paths.cache) evita
  // que el SO recorte el archivo intermedio a mitad de la descarga (la causa
  // original del ENOENT en el handoff descarga→descifrado).
  const dir = new Directory(Paths.document, "music");
  dir.create({ intermediates: true, idempotent: true });
  const tempDir = new Directory(dir, "temp");
  tempDir.create({ intermediates: true, idempotent: true });
  console.log(`📁 [download] Directorio final: ${dir.uri}`);
  console.log(`📁 [download] Carpeta temporal: ${tempDir.uri}`);

  // runId por ejecución: aísla la .enc de cada corrida y elimina colisiones
  // entre procesos concurrentes (cola + testing) que compartan el mismo SNG_ID.
  const runId = Date.now().toString(36);

  // Nombre de archivo sanitizado
  const baseName = sanitizeFileName(`${track.ART_NAME} - ${track.SNG_TITLE}`);
  const fileName = (baseName || `track-${track.SNG_ID}`) + ".mp3";
  // El .mp3 descifrado se genera en temp/ y luego se mueve a la raíz de music/
  const outFile = new File(tempDir, fileName);
  const finalTarget = new File(dir, fileName);
  console.log(`📁 [download] Archivo salida: ${fileName}`);

  // Clave Blowfish
  console.log(
    `🔑 [download] Generando clave Blowfish para SNG_ID=${track.SNG_ID}...`,
  );
  const audioKey = await generateBlowfishKey(track.SNG_ID);
  console.log(`🔑 [download] Clave generada (${audioKey.length} chars)`);

  // .enc temporal en music/temp: la fase 1 lo escribe a velocidad de red y la
  // fase 2 lo descifra. El sufijo runId garantiza que el finally de otro
  // proceso no borre esta .enc a mitad de camino.
  const tempFile = new File(tempDir, `deezer-${track.SNG_ID}-${runId}.enc`);

  const failures: string[] = [];

  // Helper para timeout en descarga
  const createDownloadSignal = (
    timeoutMs: number,
    externalSignal?: AbortSignal,
  ) => {
    const controller = new AbortController();
    const timeoutId = setTimeout(() => controller.abort(), timeoutMs);

    if (externalSignal) {
      externalSignal.addEventListener("abort", () => {
        clearTimeout(timeoutId);
        controller.abort();
      });
    }

    return {
      signal: controller.signal,
      cleanup: () => clearTimeout(timeoutId),
    };
  };

  // Intentar cada CDN en orden
  for (const [index, source] of orderedSources.entries()) {
    const sourceHost = new URL(source.url).host;
    console.log(
      `⬇️ [download] >>> INTENTO ${index + 1}/${orderedSources.length} - CDN: ${sourceHost} <<<`,
    );

    // Timeout de 5 minutos para la descarga
    const { signal: downloadSignal, cleanup: cleanupDownload } =
      createDownloadSignal(300000, signal);

    try {
      if (signal?.aborted) throw new Error("Descarga cancelada");

      const targetUrl = useProxy ? wrapWithProxy(source.url) : source.url;
      const isMobile = /\/mobile\//.test(source.url);

      console.log(
        `⬇️ [download] URL final: ${targetUrl.slice(0, 150)}${targetUrl.length > 150 ? "..." : ""}`,
      );
      console.log(
        `⬇️ [download] User-Agent: ${isMobile ? "MOBILE" : "DESKTOP"}`,
      );

      // Función generadora para leer la respuesta HTTP como AsyncIterable
      async function* responseReader() {
        // @ts-ignore - ReadableStream de fetch es un AsyncIterable en react-native/hermes
        const reader = response.body!.getReader();
        while (true) {
          const { done, value } = await reader.read();
          if (done) break;
          if (value) yield value;
        }
      }

      // ════════════ FASE 1/2: DESCARGA DEL .ENC A VELOCIDAD DE RED ════════════
      console.log(
        `⬇️ [download] ▶ FASE 1/2: descargando .enc → ${tempFile.uri}`,
      );

      const response = await fetch(targetUrl, {
        headers: {
          "User-Agent": isMobile ? UA_MOBILE : UA_DESKTOP,
        },
        signal: downloadSignal,
      });

      if (!response.ok || !response.body) {
        throw new Error(
          `HTTP Error ${response.status}: ${response.statusText}`,
        );
      }

      const contentLengthHeader = response.headers.get("content-length");
      const totalBytes = contentLengthHeader
        ? parseInt(contentLengthHeader, 10)
        : track.FILESIZE_MP3_128 || 0;

      // Sin descifrado en este bucle: la red corre a tope y solo hay una
      // writeBytes al bridge por cada ~READ_BYTES (~384 KB) acumulados.
      tempFile.create({ overwrite: true });
      const encHandle = tempFile.open(FileMode.WriteOnly);
      let bytesDownloaded = 0;
      let dlStart = 0; // 0 = aún no llega data: el tiempo de conexión no cuenta
      let batch: Uint8Array[] = [];
      let batchLen = 0;
      const flushBatch = () => {
        if (batch.length === 0) return;
        encHandle.writeBytes(Buffer.concat(batch, batchLen));
        batch = [];
        batchLen = 0;
      };
      // El progreso se rinde con cada chunk recibido: la barra se mueve desde el
      // primer byte, no desde que se conectó el fetch.
      const reportDownloadProgress = () => {
        onProgress?.({
          phase: "downloading",
          ...(totalBytes > 0
            ? {
                percent: Math.min(
                  100,
                  Math.round((bytesDownloaded / totalBytes) * 100),
                ),
              }
            : {}),
          downloaded: bytesDownloaded,
          total: totalBytes,
        });
      };

      for await (const chunk of responseReader()) {
        if (signal?.aborted) throw new Error("Descarga cancelada");
        if (dlStart === 0) dlStart = Date.now(); // la velocidad solo cuenta desde el 1er byte
        batch.push(chunk);
        batchLen += chunk.length;
        bytesDownloaded += chunk.length;
        reportDownloadProgress();
        if (batchLen >= READ_BYTES) flushBatch();
      }
      flushBatch();
      encHandle.close();
      cleanupDownload();

      if (bytesDownloaded === 0) {
        throw new Error("Stream vacío: la CDN no envió ningún byte");
      }

      // Verificación post-close: el .enc debe existir y tener EXACTAMENTE los
      // bytes que la red envió. Si no (truncado, recortado por el SO...), se
      // lanza un error limpio para que el bucle re-intente las CDNs siguientes
      // en vez de pasar a FASE 2 con un archivo basura.
      if (!tempFile.exists || tempFile.size !== bytesDownloaded) {
        const actual = tempFile.exists ? tempFile.size : 0;
        throw new Error(
          `.enc incompleto: ${bytesDownloaded} bytes leídos, ${actual} en disco (${tempFile.uri})`,
        );
      }

      const dlMs = Date.now() - dlStart;
      const dlKbS =
        dlMs > 0 ? Math.round(bytesDownloaded / 1024 / (dlMs / 1000)) : 0;
      console.log(
        `⬇️ [download] ✓ .enc descargado: ${bytesDownloaded} bytes en ${dlMs}ms (${dlKbS} KB/s de red, sin contar conexión) → ${tempFile.uri}`,
      );

      // ════════════ FASE 2/2: DESCIFRADO .enc → .mp3 ════════════
      console.log("⬇️ [download] ▶ FASE 2/2: descifrando .enc → .mp3...");
      const decStart = Date.now();

      const sourceHandle = tempFile.open(FileMode.ReadOnly);
      outFile.create({ overwrite: true });
      const destinationHandle = outFile.open(FileMode.WriteOnly);
      let bytesDecrypted = 0;

      // Generador que lee el .enc en lotes de READ_BYTES y rinde progreso
      async function* encFileReader(): AsyncGenerator<
        Uint8Array,
        void,
        unknown
      > {
        while (true) {
          if (signal?.aborted) throw new Error("Descarga cancelada");
          const chunk = sourceHandle.readBytes(READ_BYTES);
          if (chunk.length === 0) break;
          bytesDecrypted += chunk.length;
          onProgress?.({
            phase: "decrypting",
            progress: Math.min(
              100,
              Math.round((bytesDecrypted / bytesDownloaded) * 100),
            ),
          });
          yield chunk;
        }
      }

      try {
        // decryptStreamGenerator rinde lotes de ~READ_BYTES: cada writeBytes es
        // un chunk de ~384 KB (no 6 KB), ~80 llamadas al bridge por canción.
        const decryptedStream = decryptStreamGenerator(
          encFileReader(),
          audioKey,
          signal,
        );
        for await (const chunk of decryptedStream) {
          destinationHandle.writeBytes(chunk);
        }
      } finally {
        destinationHandle.close();
        sourceHandle.close();
      }

      const decMs = Date.now() - decStart;
      const outputSize = outFile.size;
      console.log(
        `⬇️ [download] ✓ .mp3 descifrado: ${outputSize} bytes en ${decMs}ms → ${outFile.uri}`,
      );

      // Ya no se necesita el .enc
      try {
        if (tempFile.exists) tempFile.delete();
      } catch {}

      // Actualizar host bueno
      updateLastGoodHost(source.url);

      // Aplicar tags ID3 (metadatos, letras, portada) sobre el .mp3 temporal
      try {
        console.log(`🏷️ [download] Aplicando tags ID3...`);
        await applyTags(outFile.uri, track.SNG_ID, opts.arl, {
          proxy: useProxy ? { wrapRequests: true } : undefined,
        });
        console.log(`✅ [download] Tags ID3 aplicados`);
      } catch (tagError: any) {
        // La descarga ya está completada: un fallo de tags no la invalida,
        // pero el archivo queda sin metadatos, así que se avisa con fuerza.
        console.warn(
          `❌ [download] Error aplicando tags ID3 (el archivo se guardó SIN metadatos):`,
          tagError instanceof Error ? tagError.message : String(tagError),
        );
        if (
          tagError instanceof Error &&
          /arl|token|sesión|session/i.test(tagError.message)
        ) {
          console.warn(
            "❌ [download] Posible causa: ARL expirado/inválido para gw-light. Regenera el ARL para recuperar los metadatos.",
          );
        }
        // No fallar la descarga por error de tags
      }

      // Mover el .mp3 descifrado de temp/ a la raíz de music/ y publicarlo en
      // MediaStore según la jerarquía configurada:
      // - Musify Songs
      // - Musify Albums/<albumName>
      // - Musify Playlists/<playlistName>
      let filePath = outFile.uri;
      try {
        await outFile.move(finalTarget, { overwrite: true });
        filePath = finalTarget.uri;

        // Determinar carpeta de destino para el MediaStore
        let targetFolder = "Musify/Musify Songs";
        if (opts.context) {
          if (opts.context.type === "album") {
            const albumPart = sanitizeFileName(opts.context.containerName || track.ALB_TITLE || "Unknown Album");
            targetFolder = `Musify/Musify Albums/${albumPart}`;
          } else if (opts.context.type === "playlist") {
            const playlistPart = sanitizeFileName(opts.context.containerName || "Unknown Playlist");
            targetFolder = `Musify/Musify Playlists/${playlistPart}`;
          }
        }

        filePath = await publishToMusicLibrary(finalTarget.uri, targetFolder);
        if (finalTarget.exists) finalTarget.delete();
        console.log(`✅ [download] Publicado en ${targetFolder}: ${filePath}`);
      } catch (error) {
        console.warn(
          "⚠️ [download] No se pudo publicar en MediaStore:",
          error,
        );
      }

      onProgress?.({ phase: "completed" });

      console.log(`🎉 [download] ========== DESCARGA COMPLETADA =========`);
      console.log(`🎉 [download] "${track.SNG_TITLE}" - ${track.ART_NAME}`);
      console.log(`🎉 [download] Archivo final: ${filePath}`);

      return {
        id: String(track.SNG_ID),
        title: track.SNG_TITLE,
        artist: track.ART_NAME,
        filePath,
      };
    } catch (error) {
      cleanupDownload();
      if (signal?.aborted) throw new Error("Descarga cancelada");

      const message = error instanceof Error ? error.message : String(error);
      console.warn(
        `⚠️ [download] CDN ${index + 1}/${orderedSources.length} falló (${sourceHost}): ${message}`,
      );
      if (error instanceof Error && error.stack) {
        console.warn(`⚠️ [download] Stack: ${error.stack}`);
      }
      failures.push(`${sourceHost}: ${message}`);
    } finally {
      // Si la .enc quedó (parcial o completa) en music/temp, se limpia aquí;
      // el siguiente intento CDN la reescribe con overwrite.
      try {
        if (tempFile.exists) tempFile.delete();
      } catch {}
    }
  }

  // Todas las CDNs fallaron: limpiar artefactos parciales en music/temp
  try {
    if (outFile.exists) outFile.delete();
    if (tempFile.exists) tempFile.delete();
  } catch {}

  const reason = failures.length ? ` (${failures.join(" | ")})` : "";
  const error = new Error(
    `Ninguna CDN sirvió el audio de ${track.SNG_TITLE}${reason}`,
  );
  console.error("❌ [download] ========== DESCARGA FALLIDA ==========");
  console.error("❌ [download] Track:", track.SNG_TITLE);
  console.error("❌ [download] Error:", error.message);
  console.error("❌ [download] Fallos:", failures);
  throw error;
}

/**
 * Descarga múltiples tracks en secuencia
 */
export async function downloadTracks(
  trackIds: (string | number)[],
  opts: DownloadOptions,
): Promise<DownloadResult[]> {
  const results: DownloadResult[] = [];

  for (let i = 0; i < trackIds.length; i++) {
    const trackId = trackIds[i];
    console.log(
      `📥 [batch] ======== TRACK ${i + 1}/${trackIds.length} ========`,
    );
    console.log(`📥 [batch] ID: ${trackId}`);

    try {
      const result = await downloadTrack(trackId, {
        ...opts,
        onProgress: (progress) => {
          opts.onProgress?.({
            ...progress,
          });
        },
      });
      results.push(result);
      console.log(`📥 [batch] ✅ Track ${i + 1} completado`);
    } catch (error) {
      console.error(`❌ [batch] Falló track ${trackId}:`, error);
      throw error;
    }
  }

  console.log(
    `📥 [batch] ======== BATCH COMPLETADO: ${results.length}/${trackIds.length} ========`,
  );
  return results;
}

export default downloadTrack;
