/**
 * Obtención de URLs de streaming desde media.deezer.com
 * Fuerza formato MP3_128
 */

import axios from "axios";
import { wrapWithProxy } from "shared";
import { StreamSource, MediaResponse } from "./types";

const MEDIA_URL = "https://media.deezer.com/v1/get_url";

const UA_DESKTOP =
  "Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/140.0.0.0 Safari/537.36";
const UA_MOBILE =
  "Mozilla/5.0 (Linux; Android 8.0) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/79.0.3945.130 Mobile Safari/537.36";

/**
 * Obtiene URLs de CDN para un track token
 * Fuerza formato MP3_128 (formato 1)
 */
export async function getStreamUrls(
  licenseToken: string,
  trackToken: string,
  useProxy = true
): Promise<StreamSource[]> {
  console.log("📡 [stream] ========== OBTENIENDO URLs DE STREAMING ==========");
  console.log(`📡 [stream] licenseToken: ${licenseToken.slice(0, 20)}...${licenseToken.slice(-10)} (${licenseToken.length} chars)`);
  console.log(`📡 [stream] trackToken: ${trackToken}`);
  console.log(`📡 [stream] useProxy: ${useProxy}`);

  const payload = {
    license_token: licenseToken,
    media: [
      {
        type: "FULL",
        formats: [{ cipher: "BF_CBC_STRIPE", format: "MP3_128" }],
      },
    ],
    track_tokens: [trackToken],
  };

  console.log("📡 [stream] Payload:", JSON.stringify(payload, null, 2));

  const targetUrl = useProxy ? wrapWithProxy(MEDIA_URL) : MEDIA_URL;
  console.log(`📡 [stream] URL destino: ${targetUrl.slice(0, 120)}${targetUrl.length > 120 ? "..." : ""}`);

  try {
    const startTime = Date.now();
    const response = await axios.post<MediaResponse>(targetUrl, payload, {
      headers: {
        "User-Agent": UA_DESKTOP,
        Referer: "https://www.deezer.com/",
        Origin: "https://www.deezer.com",
        "Content-Type": "application/json",
      },
      validateStatus: () => true,
    });

    console.log(`📡 [stream] Request completado en ${Date.now() - startTime}ms`);
    console.log("📡 [stream] Status HTTP:", response.status);
    console.log("📡 [stream] Headers:", JSON.stringify(response.headers, null, 2).slice(0, 500));
    console.log("📡 [stream] Respuesta completa:", JSON.stringify(response.data, null, 2));

    if (!response.data?.data?.[0]?.media?.[0]?.sources) {
      const errorMsg = `get_url failed: ${JSON.stringify(response.data).slice(0, 500)}`;
      console.error("❌ [stream] Estructura de respuesta inesperada");
      console.error("❌ [stream] Se esperaba: { data: [{ media: [{ sources: [] }] }] }");
      console.error("❌ [stream] Recibido:", JSON.stringify(response.data, null, 2));
      throw new Error(errorMsg);
    }

    const sources = response.data.data[0].media[0].sources;
    console.log(`✅ [stream] ${sources.length} CDNs disponibles`);
    sources.forEach((s, i) => {
      try {
        const url = new URL(s.url);
        console.log(`  [${i}] ${url.host} | ${url.pathname.slice(0, 60)}...`);
      } catch {
        console.log(`  [${i}] ${s.url.slice(0, 100)}...`);
      }
    });
    console.log("📡 [stream] ========== STREAM URLs OBTENIDAS ==========");

    return sources;
  } catch (error) {
    console.error("❌ [stream] ========== ERROR ==========");
    if (axios.isAxiosError(error)) {
      console.error("❌ [stream] Error de red:", error.message);
      console.error("❌ [stream] Status:", error.response?.status);
      console.error("❌ [stream] Response data:", error.response?.data);
      console.error("❌ [stream] Request URL:", error.config?.url);
    } else {
      console.error("❌ [stream] Error:", error);
    }
    throw error;
  }
}