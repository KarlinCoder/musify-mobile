/** API pública de Deezer (sin autenticación). */
export const DEEZER_API_URL = "https://api.deezer.com";

/** Timeout por defecto de cada request (el proxy de Musify puede tardar). */
export const DEFAULT_TIMEOUT_MS = 60_000;

/** Intentos totales por request (el proxy de Musify falla de forma intermitente). */
export const REQUEST_ATTEMPTS = 3;

export const RETRY_DELAYS_MS = [500, 1500];

/** Estados que el proxy devuelve cuando la conexión con Deezer falla. */
export const RETRYABLE_STATUS = new Set([408, 425, 429, 500, 502, 503, 504]);
