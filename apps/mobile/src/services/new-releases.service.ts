import {
  buildPictureCdnUrl,
  createDeezerGwClient,
  DEFAULT_PAGE_SUPPORT,
  type GwAlbum,
  type GwPicture,
  type GwPlaylist,
} from "deezer-gw";
import { isOfficialDeezerAuthor } from "@/utils/is-official-plyalist";

const DEEZER_ARL = process.env.EXPO_PUBLIC_DEEZER_ARL!;

/** Portadas del CDN de Deezer vía la utilidad compartida de `deezer-gw`. */
const gwPictureUrl = (picture: GwPicture | undefined, size = 250): string | null =>
  buildPictureCdnUrl(picture, size);

/** Sección del canal "Nuevos lanzamientos" (`channels/new`). */
export interface GwNewReleaseSection {
  /** Título de la sección (p. ej. "Selecciones nuevas de la semana"). */
  title: string;
  subtitle?: string;
  /** Álbumes de la fila, ya mapeados al tipo `Album` del app. */
  albums: Album[];
  /** Playlists de la fila, ya mapeadas al tipo `Playlist` del app. */
  playlists: Playlist[];
}

const toAlbum = (item: {
  id: string;
  title?: string;
  subtitle?: string;
  pictures?: GwPicture[];
  data: GwAlbum;
}): Album => {
  const data = item.data;
  const picture =
    item.pictures?.[0] ??
    (data.ALB_PICTURE ? { md5: data.ALB_PICTURE, type: "album" } : undefined);

  // En `channels/new` los álbumes no traen `ARTISTS[]`: el artista viene
  // como par directo (`ART_ID`/`ART_NAME`). Fallback final: `subtitle` ("de X").
  const artists = data.ARTISTS?.length
    ? data.ARTISTS.map((artist) => ({
        id: artist.ART_ID,
        name: artist.ART_NAME,
        picture: artist.ART_PICTURE
          ? gwPictureUrl({ md5: artist.ART_PICTURE, type: "artist" })
          : null,
      }))
    : data.ART_NAME
      ? [{ id: data.ART_ID ?? "", name: data.ART_NAME, picture: null }]
      : item.subtitle?.startsWith("de ")
        ? [{ id: "", name: item.subtitle.slice(3), picture: null }]
        : [];

  return {
    id: item.id,
    title: item.title ?? data.ALB_TITLE ?? "",
    cover: gwPictureUrl(picture, 250),
    artists,
    explicit_lyrics: data.EXPLICIT_ALBUM_CONTENT?.EXPLICIT_LYRICS_STATUS === 1,
    // `TYPE` de Deezer: 0 = ALBUM, 1 = SINGLE, 3 = EP.
    type: data.TYPE === "1" ? "SINGLE" : data.TYPE === "3" ? "EP" : "ALBUM",
  };
};

const toPlaylist = (item: {
  id: string;
  title?: string;
  pictures?: GwPicture[];
  data: GwPlaylist;
}): Playlist => {
  const data = item.data;
  const picture =
    item.pictures?.[0] ??
    (data.PLAYLIST_PICTURE
      ? { md5: data.PLAYLIST_PICTURE, type: data.PICTURE_TYPE }
      : undefined);

  return {
    id: item.id,
    title: item.title ?? data.TITLE ?? "",
    picture: gwPictureUrl(picture, 250),
    nb_tracks: data.NB_SONG ?? 0,
    is_official: isOfficialDeezerAuthor(data.PARENT_USERNAME ?? ""),
    description: data.DESCRIPTION ?? null,
  };
};

/**
 * Secciones del canal "Nuevos lanzamientos" (`channels/new`): cada sección
 * es una fila horizontal con sus álbumes y playlists.
 */
export const getNewReleaseSectionsGw = async (): Promise<
  GwNewReleaseSection[]
> => {
  const client = createDeezerGwClient({
    arl: DEEZER_ARL,
    proxy: { wrapRequests: true },
  });

  const page = await client.pageGet({
    PAGE: "channels/new",
    SUPPORT: DEFAULT_PAGE_SUPPORT,
  });

  return (page.sections ?? [])
    .filter((section) => !!section.title)
    .map((section) => ({
      title: section.title!,
      subtitle: section.subtitle,
      albums: (section.items ?? [])
        .filter((item) => item.type === "album")
        .map((item) =>
          toAlbum({
            id: item.id,
            title: item.title,
            subtitle: item.subtitle,
            pictures: item.pictures,
            data: item.data as GwAlbum,
          }),
        ),
      playlists: (section.items ?? [])
        .filter((item) => item.type === "playlist")
        .map((item) =>
          toPlaylist({
            id: item.id,
            title: item.title,
            pictures: item.pictures,
            data: item.data as GwPlaylist,
          }),
        ),
    }));
};
