/**
 * Constantes HTTP y User Agents
 */

export const UA_DESKTOP =
  "Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/140.0.0.0 Safari/537.36";

export const UA_MOBILE =
  "Mozilla/5.0 (Linux; Android 8.0) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/79.0.3945.130 Mobile Safari/537.36";

/** Nombre de la carpeta pública donde se guarda el audio: Music/musify. */
export const ALBUM_NAME = "musify";

/** Deezer cifra el audio en bloques de 2048 bytes: 1 de cada 3 va cifrado. */
export const BLOCK_BYTES = 2048;
export const STRIPE_BYTES = 6144;
/** Lectura por pasada al descifrar (~384 KB, múltiplo del stripe). */
export const READ_BYTES = STRIPE_BYTES * 64;