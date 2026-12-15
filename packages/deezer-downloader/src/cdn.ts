/**
 * Selección de mejor CDN con probe paralelo
 * Compatible con Hermes JS
 */

import axios from "axios";
import { wrapWithProxy } from "shared";
import { StreamSource } from "./types";

const UA_DESKTOP =
  "Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/140.0.0.0 Safari/537.36";
const UA_MOBILE =
  "Mozilla/5.0 (Linux; Android 8.0) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/79.0.3945.130 Mobile Safari/537.36";

let lastGoodHost: string | null = null;

function sourceHost(url: string): string {
  try {
    return new URL(url).host;
  } catch {
    return url;
  }
}

async function probeCdn(
  url: string,
  useProxy: boolean,
  timeoutMs = 3000
): Promise<{ url: string; ok: boolean; host: string }> {
  const controller = new AbortController();
  const timeout = setTimeout(() => controller.abort(), timeoutMs);
  const host = sourceHost(url);

  try {
    const targetUrl = useProxy ? wrapWithProxy(url) : url;
    const isMobile = /\/mobile\//.test(url);

    console.log(`🔍 [cdn] Probe → ${host} (${useProxy ? "proxy" : "directo"}) timeout=${timeoutMs}ms`);

    const res = await axios.head(targetUrl, {
      signal: controller.signal,
      headers: {
        Range: "bytes=0-0",
        "User-Agent": isMobile ? UA_MOBILE : UA_DESKTOP,
      },
      validateStatus: (s) => s >= 200 && s < 400,
    });

    clearTimeout(timeout);
    console.log(`✅ [cdn] Probe OK → ${host} status=${res.status}`);
    return { url, ok: res.status >= 200 && res.status < 400, host };
  } catch (error) {
    clearTimeout(timeout);
    if (axios.isAxiosError(error)) {
      console.log(`❌ [cdn] Probe FALLÓ → ${host}: ${error.message} (status: ${error.response?.status})`);
    } else {
      console.log(`❌ [cdn] Probe ERROR → ${host}: ${error}`);
    }
    return { url, ok: false, host };
  }
}

/**
 * Selecciona la mejor CDN:
 * 1. Si hay lastGoodHost conocido, lo prueba primero
 * 2. Probe paralelo a TODAS las CDNs (orden inverso)
 * 3. Devuelve la primera que responde OK
 * 4. Fallback: orden inverso original si todas fallan
 */
export async function selectBestCdn(
  sources: StreamSource[],
  useProxy: boolean
): Promise<StreamSource[]> {
  console.log(`🔍 [cdn] ========== SELECCIONANDO MEJOR CDN =========`);
  console.log(`🔍 [cdn] Total CDNs: ${sources.length} | useProxy: ${useProxy} | lastGoodHost: ${lastGoodHost ?? "none"}`);

  sources.forEach((s, i) => {
    try {
      const u = new URL(s.url);
      console.log(`🔍 [cdn]   [${i}] ${u.host} | ${u.pathname.slice(0, 50)}...`);
    } catch {
      console.log(`🔍 [cdn]   [${i}] ${s.url.slice(0, 80)}...`);
    }
  });

  // 1. Si tenemos host guardado, ponerlo primero
  if (lastGoodHost) {
    const known = sources.find((s) => sourceHost(s.url) === lastGoodHost);
    if (known) {
      console.log(`🔍 [cdn] Host conocido encontrado: ${lastGoodHost} → PRIMERO`);
      return [known, ...sources.filter((s) => s !== known)];
    } else {
      console.log(`🔍 [cdn] Host guardado ${lastGoodHost} no está en la lista actual`);
    }
  }

  // 2. Probe paralelo a TODAS las CDNs (orden inverso)
  const reversedSources = [...sources].reverse();
  console.log(`🔍 [cdn] Probando ${reversedSources.length} CDNs en paralelo (orden inverso)...`);

  const probeStart = Date.now();
  const probeResults = await Promise.all(
    reversedSources.map((s) => probeCdn(s.url, useProxy))
  );
  console.log(`🔍 [cdn] Probes completados en ${Date.now() - probeStart}ms`);

  const working = probeResults.filter((r) => r.ok);
  const failed = probeResults.filter((r) => !r.ok);

  console.log(`🔍 [cdn] Resultados: ${working.length} OK, ${failed.length} FALLARON`);
  working.forEach((w, i) => console.log(`🔍 [cdn]   OK [${i}] ${w.host}`));
  failed.forEach((f, i) => console.log(`🔍 [cdn]   FAIL [${i}] ${f.host}`));

  if (working.length > 0) {
    const best = working[0];
    console.log(`✅ [cdn] MEJOR CDN: ${best.host} (primera en responder)`);
    const ordered = [
      best,
      ...working.slice(1),
      ...failed,
    ];
    console.log("🔍 [cdn] Orden final:", ordered.map(o => sourceHost(o.url)).join(" > "));
    console.log("🔍 [cdn] ========== CDN SELECCIONADA ==========");
    return ordered.map((r) => ({ url: r.url }));
  }

  // 3. Fallback: todas fallaron el probe, usar orden inverso original
  console.warn(`⚠️ [cdn] Ninguna CDN respondió al probe, usando orden inverso por defecto`);
  console.log("🔍 [cdn] Orden fallback:", reversedSources.map(s => sourceHost(s.url)).join(" > "));
  console.log("🔍 [cdn] ========== CDN SELECCIONADA (FALLBACK) ==========");
  return reversedSources;
}

/**
 * Actualiza el host guardado tras descarga exitosa
 */
export function updateLastGoodHost(url: string): void {
  lastGoodHost = sourceHost(url);
  console.log(`✅ [cdn] Host de CDN guardado para próxima vez: ${lastGoodHost}`);
}

/**
 * Resetea el host guardado (útil para testing o cambio de red)
 */
export function resetLastGoodHost(): void {
  lastGoodHost = null;
  console.log("🔄 [cdn] Host guardado reseteado");
}