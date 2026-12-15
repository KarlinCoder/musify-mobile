/**
 * Autenticación y metadata con Deezer usando solo deezer-gw
 * - license_token via deezer.getUserData
 * - metadata via deezer.pageTrack
 */

import {
  createDeezerGwClient,
  type DeezerGwClient,
  GwUserData,
  GwTrack,
} from "deezer-gw";
import { AuthData, TrackMetadata } from "./types";

/**
 * Autentica con ARL y obtiene license_token via deezer-gw (deezer.getUserData)
 */
export async function authenticate(
  arl: string,
  useProxy = true,
): Promise<AuthData> {
  console.log(
    "🔐 [auth] ========== INICIANDO AUTENTICACIÓN (deezer-gw) ==========",
  );
  console.log(
    `🔐 [auth] ARL: ${arl.slice(0, 10)}...${arl.slice(-4)} (len=${arl.length})`,
  );
  console.log(`🔐 [auth] useProxy: ${useProxy}`);

  const gw = createDeezerGwClient({
    arl,
    proxy: useProxy ? { wrapRequests: true } : { wrapRequests: false },
    showLogs: true,
  });

  try {
    // Obtener license_token + userData en una sola llamada (bootstrap)
    console.log(
      "🔐 [auth] Obteniendo sesión y license_token (deezer.getUserData)...",
    );
    const authStart = Date.now();
    const {
      token: licenseToken,
      expirationTimestamp,
      licenseCountry,
    } = await gw.getLicenseToken();
    console.log(`✅ [auth] Sesión lista en ${Date.now() - authStart}ms`);

    console.log(
      `✅ [auth] license_token obtenido (${licenseToken.length} chars)`,
    );
    console.log(
      `✅ [auth] license_token preview: ${licenseToken.slice(0, 20)}...${licenseToken.slice(-10)}`,
    );
    console.log(
      `✅ [auth] expirationTimestamp: ${expirationTimestamp} (${new Date(expirationTimestamp * 1000).toISOString()})`,
    );
    console.log(`✅ [auth] licenseCountry: ${licenseCountry}`);

    // userId del currentSession
    const userId = gw.session.userId || "unknown";

    console.log("🔐 [auth] ========== AUTENTICACIÓN COMPLETADA ==========");
    return { jwt: "", licenseToken, userId };
  } catch (error) {
    console.error("❌ [auth] ========== ERROR EN AUTENTICACIÓN ==========");
    console.error("❌ [auth] Error:", error);
    if (error instanceof Error) {
      console.error("❌ [auth] Message:", error.message);
      console.error("❌ [auth] Stack:", error.stack);
    }
    throw error;
  }
}

/**
 * Obtiene metadata de track via deezer-gw (pageTrack)
 */
export async function fetchTrackMetadata(
  arl: string,
  trackId: string | number,
  useProxy = true,
): Promise<TrackMetadata> {
  console.log(
    `🎵 [metadata] Consultando metadata para track ${trackId} via deezer-gw...`,
  );

  const gw = createDeezerGwClient({
    arl,
    proxy: useProxy ? { wrapRequests: true } : { wrapRequests: false },
    showLogs: true,
  });

  try {
    const result = await gw.pageTrack({ SNG_ID: String(trackId) });
    console.log(
      "🎵 [metadata] Respuesta pageTrack:",
      JSON.stringify(result).slice(0, 500),
    );

    const track = result?.DATA;
    if (!track) {
      throw new Error(`Track ${trackId} not found`);
    }

    // Convert GwTrack to TrackMetadata (compatibilidad con types.ts)
    const metadata: TrackMetadata = {
      SNG_ID: track.SNG_ID,
      SNG_TITLE: track.SNG_TITLE,
      ART_NAME: track.ART_NAME,
      MD5_ORIGIN: track.MD5_ORIGIN,
      TRACK_TOKEN: track.TRACK_TOKEN,
      FILESIZE_MP3_128: Number(track.FILESIZE_MP3_128) || 0,
      FALLBACK: track.FALLBACK ? { SNG_ID: track.FALLBACK.SNG_ID } : undefined,
      ALB_ID: track.ALB_ID,
      ALB_TITLE: track.ALB_TITLE,
    };

    if (!metadata.MD5_ORIGIN && metadata.FALLBACK?.SNG_ID) {
      console.log(
        `🎵 [metadata] Track sin MD5_ORIGIN, probando fallback ${metadata.FALLBACK.SNG_ID}`,
      );
      return fetchTrackMetadata(arl, metadata.FALLBACK.SNG_ID, useProxy);
    }

    console.log(
      `✅ [metadata] Track: "${metadata.SNG_TITLE}" - ${metadata.ART_NAME} (MP3_128: ${metadata.FILESIZE_MP3_128} bytes)`,
    );
    return metadata;
  } catch (error) {
    console.error(`❌ [metadata] Error consultando track ${trackId}:`, error);
    throw error;
  }
}
