import {
  buildPictureCdnUrl,
  createDeezerGwClient,
  type GwAlbum,
  type GwSearchArtist,
  type GwSearchPlaylist,
  type GwTrack,
} from "deezer-gw";
import { isOfficialDeezerAuthor } from "@/utils/is-official-plyalist";

const DEEZER_ARL = process.env.EXPO_PUBLIC_DEEZER_ARL!;

/**
 * Búsqueda global vía `deezer.pageSearch` (gw-light, autenticado con ARL y
 * envuelto por el proxy de Musify). Reemplaza al antiguo cliente GraphQL
 * (`pipe.deezer.com`), que se colgaba: sin proxy ni timeout, el
 * `Promise.all` de la búsqueda nunca se resolvía y la pantalla mostraba el
 * loader eternamente.
 */
const gwClient = createDeezerGwClient({
  arl: DEEZER_ARL,
  proxy: { wrapRequests: true },
  timeoutMs: 60_000,
});

const MAX_RESULTS = 10;

/**
 * Portadas de gw-light: `md5`/`type` → URL del CDN de Deezer. Usa la utilidad
 * compartida de `deezer-gw` (host `cdn-images.dzcdn.net` + segmento correcto:
 * el segmento `album` devuelve 403; las imágenes de álbum van por `cover`).
 */
const gwPictureUrl = (picture: { md5: string; type: string } | undefined): string | null =>
  buildPictureCdnUrl(picture);

/**
 * Resultados de búsqueda, mapeados a los tipos `Track`/`Album`/`Artist`/
 * `Playlist` del app para reutilizar los cards existentes.
 */
export interface DeezerSearchResults {
  tracks: Track[];
  albums: Album[];
  artists: Artist[];
  playlists: Playlist[];
}

/* ----------------------- Mapeo defensivo TRACK/ALBUM ---------------------- */

/**
 * En las capturas de `pageSearch`, `TRACK.data` y `ALBUM.data` llegan como
 * `unknown` y a menudo vacías pese a `total > 0`. Solo se mapea el item si
 * trae el ID que el app usa para navegar/reproducir.
 */
function isGwTrackLike(item: unknown): item is GwTrack {
  return (
    !!item &&
    typeof item === "object" &&
    typeof (item as Record<string, unknown>).SNG_ID === "string"
  );
}

function isGwAlbumLike(item: unknown): item is GwAlbum {
  return (
    !!item &&
    typeof item === "object" &&
    typeof (item as Record<string, unknown>).ALB_ID === "string"
  );
}

/** Artistas de una canción: `ARTISTS[]` si viene, si no el par directo. */
function trackArtists(track: GwTrack): Artist[] {
  // Deduplicar artistas por ID para evitar repetidos
  const artistMap = new Map<string, { id: string; name: string; picture: string | null }>();
  if (track.ARTISTS?.length) {
    for (const artist of track.ARTISTS) {
      if (artist.ART_ID && !artistMap.has(artist.ART_ID)) {
        artistMap.set(artist.ART_ID, {
          id: artist.ART_ID,
          name: artist.ART_NAME,
          picture: gwPictureUrl(
            artist.ART_PICTURE
              ? { md5: artist.ART_PICTURE, type: "artist" }
              : undefined,
          ),
        });
      }
    }
  } else if (track.ART_NAME && track.ART_ID) {
    artistMap.set(track.ART_ID, { id: track.ART_ID, name: track.ART_NAME, picture: null });
  }
  return Array.from(artistMap.values());
}

function toSearchTrack(item: GwTrack): Track {
  return {
    id: item.SNG_ID,
    title: item.SNG_TITLE,
    album: {
      id: item.ALB_ID,
      name: item.ALB_TITLE,
      cover: gwPictureUrl(
        item.ALB_PICTURE ? { md5: item.ALB_PICTURE, type: "album" } : undefined,
      ),
    },
    artists: trackArtists(item),
    duration: Number(item.DURATION) || 0,
    explicit_lyrics: item.EXPLICIT_TRACK_CONTENT?.EXPLICIT_LYRICS_STATUS === 1,
    isrc: item.ISRC ?? null,
  };
}

function toSearchAlbum(item: GwAlbum): Album {
  // Deduplicar artistas por ID para evitar repetidos (ej. mismo artista en varios roles)
  const artistMap = new Map<string, { id: string; name: string; picture: string | null }>();
  if (item.ARTISTS?.length) {
    for (const artist of item.ARTISTS) {
      if (artist.ART_ID && !artistMap.has(artist.ART_ID)) {
        artistMap.set(artist.ART_ID, {
          id: artist.ART_ID,
          name: artist.ART_NAME,
          picture: gwPictureUrl(
            artist.ART_PICTURE
              ? { md5: artist.ART_PICTURE, type: "artist" }
              : undefined,
          ),
        });
      }
    }
  } else if (item.ART_NAME && item.ART_ID) {
    artistMap.set(item.ART_ID, { id: item.ART_ID, name: item.ART_NAME, picture: null });
  }
  const artists = Array.from(artistMap.values());

  // `TYPE` de Deezer: 1 = ALBUM, 0 = SINGLE, 3 = EP (valores reales de la API).
  const type = String(item.TYPE ?? "");
  return {
    id: item.ALB_ID,
    title: item.ALB_TITLE,
    cover: gwPictureUrl(
      item.ALB_PICTURE ? { md5: item.ALB_PICTURE, type: "album" } : undefined,
    ),
    artists,
    explicit_lyrics: item.EXPLICIT_ALBUM_CONTENT?.EXPLICIT_LYRICS_STATUS === 1,
    type: type === "1" ? "ALBUM" : type === "3" ? "EP" : "SINGLE",
  };
}

/* ------------------------------- Export ---------------------------------- */

/**
 * Búsqueda única (`deezer.pageSearch`) para las 4 secciones que muestra la
 * app: canciones, álbumes, artistas y playlists. Cualquier fallo de red o
 * del proxy propaga el error a la UI (`DataLoadError`), nunca deja el
 * spinner girando.
 */
export async function searchDeezer(
  query: string,
): Promise<DeezerSearchResults> {
  const result = await gwClient.pageSearch({ QUERY: query, NB: MAX_RESULTS });

  // DEBUG: ver estructura real de la respuesta
  console.log("🔍 [search] pageSearch result:", {
    hasTrack: !!result.TRACK,
    trackTotal: result.TRACK?.total,
    trackDataLen: result.TRACK?.data?.length,
    hasAlbum: !!result.ALBUM,
    albumTotal: result.ALBUM?.total,
    albumDataLen: result.ALBUM?.data?.length,
    hasArtist: !!result.ARTIST,
    artistDataLen: result.ARTIST?.data?.length,
    hasPlaylist: !!result.PLAYLIST,
    playlistDataLen: result.PLAYLIST?.data?.length,
    topResult: result.TOP_RESULT?.map((r) => ({ type: r.__TYPE__, id: "ART_ID" in r ? r.ART_ID : "PLAYLIST_ID" in r ? r.PLAYLIST_ID : "SHOW_ID" in r ? r.SHOW_ID : "unknown" })),
  });

  const tracks = (result.TRACK?.data ?? [])
    .filter(isGwTrackLike)
    .map(toSearchTrack);

  // Álbumes: si ALBUM.data está vacío, extraer de tracks únicos
  const albumMap = new Map<string, GwAlbum>();
  // Obtener ALB_PICTURE (md5) directo del track original si disponible
  // Necesitamos acceso a los tracks crudos antes del mapeo
  // Como workaround, usamos el track que ya mapeamos y buscamos el original
  const rawTracks = (result.TRACK?.data ?? []).filter(isGwTrackLike);
  for (const rawTrack of rawTracks) {
    const albId = rawTrack.ALB_ID;
    const albTitle = rawTrack.ALB_TITLE;
    const albPicture = rawTrack.ALB_PICTURE; // md5 directo
    if (albId && !albumMap.has(albId)) {
      const albumData = (result.ALBUM?.data ?? []).find(
        (a: unknown) => isGwAlbumLike(a) && a.ALB_ID === albId,
      );
      if (albumData && isGwAlbumLike(albumData)) {
        albumMap.set(albId, albumData);
      } else {
        albumMap.set(albId, {
          ALB_ID: albId,
          ALB_TITLE: albTitle,
          ALB_PICTURE: albPicture || "",
          TYPE: "1",
          ARTISTS: rawTrack.ARTISTS?.map((a) => ({
            ART_ID: a.ART_ID,
            ART_NAME: a.ART_NAME,
            ART_PICTURE: a.ART_PICTURE || "",
          })) ?? [],
          __TYPE__: "album",
        } as GwAlbum);
      }
    }
  }

  return {
    tracks,
    albums: Array.from(albumMap.values()).map(toSearchAlbum),
    artists: (result.ARTIST?.data ?? []).map((item: GwSearchArtist) => ({
      id: item.ART_ID,
      name: item.ART_NAME,
      picture: gwPictureUrl(
        item.ART_PICTURE ? { md5: item.ART_PICTURE, type: "artist" } : undefined,
      ),
    })),
    playlists: (result.PLAYLIST?.data ?? []).map((item: GwSearchPlaylist) => ({
      id: item.PLAYLIST_ID,
      title: item.TITLE,
      picture: gwPictureUrl(
        item.PLAYLIST_PICTURE
          ? { md5: item.PLAYLIST_PICTURE, type: item.PICTURE_TYPE || "playlist" }
          : item.PARENT_USER_PICTURE
            ? { md5: item.PARENT_USER_PICTURE, type: "user" }
            : undefined,
      ),
      nb_tracks: item.NB_SONG ?? 0,
      is_official: isOfficialDeezerAuthor(item.PARENT_USERNAME ?? ""),
      description: null,
    })),
  };
}
