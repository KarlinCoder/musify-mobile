import type { GwPicture } from "./types";

/**
 * Segmento de URL del CDN de Deezer por tipo de imagen.
 *
 * Verificado en vivo contra `cdn-images.dzcdn.net`: el segmento `album` está
 * muerto — devuelve `403 text/plain` para CUALQUIER md5 (de álbum, artista,
 * playlist o usuario). Las imágenes de álbum deben pedirse por el segmento
 * `cover` (el mismo que usa la API pública de Deezer).
 */
const CDN_SEGMENT_BY_TYPE: Record<string, string> = {
  album: "cover",
  artist: "artist",
  playlist: "playlist",
  user: "user",
  cover: "cover",
};

/**
 * Construye la URL de una portada del CDN de Deezer a partir de un
 * `GwPicture` (`{ md5, type }`) de gw-light.
 *
 * Formato canónico (el de la API pública):
 * `https://cdn-images.dzcdn.net/images/{segmento}/{md5}/{size}x{size}-000000-80-0-0.jpg`
 *
 * @param picture Portada (o `undefined`/`null` si el ítem no trae md5).
 * @param size Lado del cuadrado en px. Tamaños documentados: 56, 250, 500 y 1000.
 * @returns La URL, o `null` si no hay md5.
 */
export const buildPictureCdnUrl = (
  picture: GwPicture | undefined,
  size = 250,
): string | null => {
  if (!picture?.md5) return null;
  const segment = CDN_SEGMENT_BY_TYPE[picture.type] ?? "cover";
  return `https://cdn-images.dzcdn.net/images/${segment}/${picture.md5}/${size}x${size}-000000-80-0-0.jpg`;
};
