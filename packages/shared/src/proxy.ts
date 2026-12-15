import { MUSIFY_PROXY_URL } from "./constants";

/** Envuelve una URL absoluta en el proxy de Musify dejando el destino en `?url=`. */
export function wrapWithProxy(url: string, proxy?: string): string {
  const proxyParam = proxy ? `&proxy=${encodeURIComponent(proxy)}` : "";
  // Note: insecure=1 requires a proxy param, so we omit it unless proxy is provided
  const insecureParam = proxy ? "&insecure=1" : "";
  return `${MUSIFY_PROXY_URL}/?url=${encodeURIComponent(url)}${proxyParam}${insecureParam}`;
}
