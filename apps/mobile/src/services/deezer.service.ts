import { createDeezerClient } from "deezer-sdk";
import { createDeezerPublicClient } from "deezer-public-sdk";
import {
  buildPictureCdnUrl,
  createDeezerGwClient,
  DEFAULT_PAGE_SUPPORT,
  type GwPicture,
  type GwPlaylist,
} from "deezer-gw";
import { isOfficialDeezerAuthor } from "@/utils/is-official-plyalist";

const DEEZER_ARL = process.env.EXPO_PUBLIC_DEEZER_ARL!;

const deezer = createDeezerClient(DEEZER_ARL, {
  proxy: { wrapRequests: true },
});

const deezerPublic = createDeezerPublicClient({
  proxy: {
    wrapRequests: true,
  },
});

export const getTrack = async (trackId: string): Promise<Track> => {
  try {
    const track = await deezer.getTrack({
      trackId,
    });

    return {
      id: track!.id,
      title: track!.title,
      album: {
        id: track!.album?.id ?? "",
        name: track!.album?.displayTitle ?? "",
        cover: track!.album?.cover?.urls[0] ?? "",
      },
      artists: track!.contributors.edges.map(({ node }) => ({
        id: node.id,
        name: node.name,
        picture: node.picture?.urls[0] ?? null,
      })),
      duration: track!.duration,
      explicit_lyrics: track!.isExplicit ?? false,
      isrc: track!.ISRC ?? null,
    };
  } catch (error) {
    const message = error instanceof Error ? error.message : String(error);
    throw new Error(`Error en getTrack: "${message}"`);
  }
};

export const getTrackPreview = async (_trackId: string): Promise<string> => {
  throw new Error("getTrackPreview no implementado");
};

export const getAlbum = async (albumId: string): Promise<AlbumFull> => {
  const album = await deezer.getAlbum({ albumId });

  const artists = album?.contributors.edges;

  const albumFull: AlbumFull = {
    id: album!.id,
    cover: album?.cover?.urls[0] ?? null,
    duration: album!.duration,
    explicit_lyrics: album?.isExplicit ?? false,
    copyright: album?.copyright ?? "",
    label: album?.label ?? "",
    nb_tracks: album!.tracksCount,
    release_date: String(album!.releaseDate),
    tracks:
      album?.tracks.edges.map((item) => {
        const track = item.node;

        const trackMapped: Track = {
          id: track!.id,
          album: {
            cover: track?.album!.cover!.urls[0] ?? null,
            id: track!.album!.id,
            name: track!.album!.displayTitle,
          },
          artists: track!.contributors!.edges.map((artist) => ({
            id: artist.node.id,
            name: artist.node.name,
            picture: artist.node.picture?.urls[0] ?? null,
          })),
          duration: track!.duration,
          explicit_lyrics: track?.isExplicit!,
          title: track?.title!,
          isrc: track!.ISRC ?? null,
        };

        return trackMapped;
      }) ?? [],
    title: album!.displayTitle,
    artists: artists!.map((artist) => ({
      id: artist.node.id,
      name: artist.node.name,
      // @ts-ignore - tipo incompleto en GraphQL response
      picture: artist.node.picture?.urls[0] ?? null,
    })),
    type:
      album!.type === "EP"
        ? "EP"
        : album?.type === "SINGLES"
          ? "SINGLE"
          : "ALBUM",
  };

  return albumFull;
};

export const getArtist = async (
  artistId: string,
): Promise<{
  artist: Artist;
  fansCount: number;
  bio: string | null;
  topTracks: Track[];
  albums: Album[];
}> => {
  try {
    const artist = await deezer.getArtist({
      artistId,
      topTracksFirst: 15,
      albumsFirst: 30,
    });

    if (!artist) {
      throw new Error(`Artista ${artistId} no encontrado`);
    }

    const topTracks: Track[] =
      artist.topTracks?.edges?.map(({ node: track }) => {
        const t = track!;
        return {
          id: t.id,
          title: t.title,
          album: {
            id: t.album?.id ?? "",
            name: t.album?.displayTitle ?? "",
            cover: t.album?.cover?.urls?.[0] ?? null,
          },
          artists:
            t.contributors?.edges?.map(({ node }) => ({
              id: node.id,
              name: node.name,
              picture: node.picture?.urls?.[0] ?? null,
            })) ?? [],
          duration: t.duration,
          explicit_lyrics: t.isExplicit ?? false,
          isrc: t.ISRC ?? null,
        };
      }) ?? [];

    const albums: Album[] =
      artist.albums?.edges?.map(({ node: album }) => {
        const a = album!;
        return {
          id: a.id,
          title: a.displayTitle,
          cover: a.cover?.urls?.[0] ?? null,
          artists:
            a.contributors?.edges?.map(({ node: contributor }) => ({
              id: contributor.id,
              name: contributor.name,
              // @ts-ignore - tipo incompleto en GraphQL response
              picture: contributor.picture?.urls?.[0] ?? null,
            })) ?? [],
          explicit_lyrics: a.isExplicit ?? false,
          type:
            a.type === "EP" ? "EP" : a.type === "SINGLES" ? "SINGLE" : "ALBUM",
        };
      }) ?? [];

    return {
      artist: {
        id: artist.id,
        name: artist.name,
        picture: artist.picture?.urls?.[0] ?? null,
      },
      fansCount: artist.fansCount ?? 0,
      bio: artist.bio?.full ?? null,
      topTracks,
      albums,
    };
  } catch (error) {
    const message = error instanceof Error ? error.message : String(error);
    throw new Error(`Error obteniendo el artista: "${message}"`);
  }
};

export const getSimilarArtists = async (
  artistId: string,
  limit = 10,
): Promise<Artist[]> => {
  try {
    const result = await deezer.getSimilarArtists({ artistId, first: limit });

    return (
      result?.relatedArtist?.edges?.map(({ node }) => {
        const n = node!;
        return {
          id: n.id,
          name: n.name,
          picture: n.picture?.urls?.[0] ?? null,
        };
      }) ?? []
    );
  } catch (error) {
    const message = error instanceof Error ? error.message : String(error);
    throw new Error(`Error obteniendo los artistas similares: "${message}"`);
  }
};

export const getRadio = async (
  artistId: string,
  limit = 25,
): Promise<Track[]> => {
  try {
    const result = await deezer.getArtistMix({ artistIds: [artistId], limit });

    const tracks: Track[] = (result?.tracks ?? []).flatMap(({ track }) => {
      if (!track) return [];

      return [
        {
          id: track.id,
          title: track.title,
          album: {
            id: track.album?.id ?? "",
            name: track.album?.displayTitle ?? "",
            cover: track.album?.cover?.urls?.[0] ?? null,
          },
          artists:
            track.contributors?.edges?.map(({ node }) => ({
              id: node.id,
              name: node.name,
              picture: node.picture?.urls?.[0] ?? null,
            })) ?? [],
          duration: track.duration,
          explicit_lyrics: track.isExplicit ?? false,
          isrc: track.ISRC ?? null,
        },
      ];
    });

    return tracks;
  } catch (error) {
    const message = error instanceof Error ? error.message : String(error);
    throw new Error(`Error obteniendo la radio: "${message}"`);
  }
};

export const getArtistPlaylists = async (
  artistId: string,
): Promise<Playlist[]> => {
  try {
    const playlists = await deezerPublic.getArtistPlaylists(artistId);

    return (playlists?.data ?? []).map((playlist) => ({
      id: playlist.id.toString(),
      title: playlist.title ?? "",
      picture: playlist.picture ?? null,
      nb_tracks: playlist.nb_tracks ?? 0,
      is_official: isOfficialDeezerAuthor(playlist.user?.name ?? ""),
      description: playlist.description ?? null,
    }));
  } catch (error) {
    const message = error instanceof Error ? error.message : String(error);
    throw new Error(`Error obteniendo las playlists del artista: "${message}"`);
  }
};

export const getArtistAlbums = async (
  artistId: string,
  limit = 20,
): Promise<Album[]> => {
  try {
    const artist = await deezer.getArtist({
      artistId,
      topTracksFirst: 0,
      albumsFirst: limit,
    });

    return (artist?.albums?.edges ?? [])
      .map((edge) => edge.node)
      .filter((edge) => edge != null)
      .map((album) => ({
        id: album.id,
        title: album.displayTitle,
        cover: album.cover?.urls[0] ?? null,
        artists: album.contributors.edges.map(({ node: contributor }) => ({
          id: contributor.id,
          name: contributor.name,
          // @ts-ignore - tipo incompleto en GraphQL response
          picture: contributor.picture?.urls[0] ?? null,
        })),
        explicit_lyrics: album.isExplicit ?? false,
        type:
          album.type === "EP"
            ? "EP"
            : album.type === "SINGLES"
              ? "SINGLE"
              : "ALBUM",
      }));
  } catch (error) {
    const message = error instanceof Error ? error.message : String(error);
    throw new Error(`Error en getArtistAlbums: "${message}"`);
  }
};

export const getPlaylist = async (
  playlistId: string,
  tracksFirst = 100,
): Promise<PlaylistFull> => {
  try {
    const playlist = await deezer.getPlaylist({
      playlistId,
      tracksFirst,
    });

    if (!playlist) {
      throw new Error(`Playlist ${playlistId} no encontrada`);
    }

    const mappedTracks: Track[] =
      playlist.tracks?.edges?.map((item) => {
        const track = item.node;
        return {
          id: track!.id,
          title: track!.title,
          album: {
            id: track?.album?.id ?? "",
            name: track?.album?.displayTitle ?? "",
            cover: track?.album?.cover?.urls[0] ?? null,
          },
          artists: (track?.contributors?.edges ?? []).map((artist) => ({
            id: artist.node.id,
            name: artist.node.name,
            picture: artist.node.picture?.urls[0] ?? null,
          })),
          duration: track!.duration,
          explicit_lyrics: track?.isExplicit ?? false,
          isrc: track?.ISRC ?? null,
        };
      }) ?? [];

    const ownerName = playlist.owner?.name ?? "";

    const playlistFull: PlaylistFull = {
      id: playlist.id,
      title: playlist.title,
      picture: playlist.picture?.urls[0] ?? null,
      description: playlist.description ?? "",
      nb_tracks: playlist.estimatedTracksCount ?? mappedTracks.length,
      is_official: isOfficialDeezerAuthor(ownerName),
      owner: playlist.owner
        ? { id: playlist.owner.id, name: playlist.owner.name }
        : null,
      duration: playlist.estimatedDuration ?? 0,
      avg_color: "",
      add_date: new Date(0),
      mod_date: new Date(0),
      tracks: mappedTracks,
      next_cursor: playlist.tracks?.pageInfo?.endCursor ?? null,
      has_next_page: playlist.tracks?.pageInfo?.hasNextPage ?? false,
    };

    return playlistFull;
  } catch (error) {
    const message = error instanceof Error ? error.message : String(error);
    throw new Error(`Error en getPlaylist: "${message}"`);
  }
};

export const getPlaylistTracks = async (
  playlistId: string,
  after?: string | null,
  first = 100,
): Promise<PlaylistTracksPage> => {
  try {
    const playlist = await deezer.getPlaylist({
      playlistId,
      tracksFirst: first,
      tracksAfter: after ?? undefined,
    });

    const mappedTracks: Track[] =
      playlist?.tracks?.edges?.map((item) => {
        const track = item.node;
        return {
          id: track!.id,
          title: track!.title,
          album: {
            id: track?.album?.id ?? "",
            name: track?.album?.displayTitle ?? "",
            cover: track?.album?.cover?.urls[0] ?? null,
          },
          artists: (track?.contributors?.edges ?? []).map((artist) => ({
            id: artist.node.id,
            name: artist.node.name,
            picture: artist.node.picture?.urls[0] ?? null,
          })),
          duration: track!.duration,
          explicit_lyrics: track?.isExplicit ?? false,
          isrc: track?.ISRC ?? null,
        };
      }) ?? [];

    return {
      tracks: mappedTracks,
      end_cursor: playlist?.tracks?.pageInfo?.endCursor ?? null,
      has_next_page: playlist?.tracks?.pageInfo?.hasNextPage ?? false,
    };
  } catch (error) {
    const message = error instanceof Error ? error.message : String(error);
    throw new Error(`Error en getPlaylistTracks: "${message}"`);
  }
};

export const getCharts = async (): Promise<Popular> => {
  try {
    const graphqlCharts = await deezer.getCharts({
      albumsFirst: 0,
      artistsFirst: 0,
      playlistsFirst: 0,
      tracksFirst: 10,
      countryCode: "US",
    });

    const restCharts = await deezerPublic.getChart(0);

    const mappedResponse: Popular = {
      tracks:
        graphqlCharts?.country?.tracks?.edges?.map(({ node: track }) => {
          const trackObject: Track = {
            id: track!.id,
            album: {
              id: track!.album?.id ?? "",
              name: track!.album?.displayTitle ?? "",
              cover: track!.album?.cover?.urls[0] ?? "",
            },
            artists:
              track?.contributors.edges.map((artist) => ({
                id: artist.node.id,
                name: artist.node.name,
                picture: artist.node.picture?.urls[0] ?? null,
              })) ?? [],
            duration: track!.duration,
            explicit_lyrics: track?.isExplicit ?? false,
            title: track!.title,
            isrc: track!.ISRC ?? null,
          };

          return trackObject;
        }) ?? [],
      albums: (restCharts.albums?.data ?? []).map((album) => ({
        id: album.id.toString(),
        title: album.title ?? "",
        cover: album.cover_medium ?? null,
        artists: [
          {
            id: album.artist?.id.toString() ?? "",
            name: album.artist?.name ?? "",
            picture: null,
          },
        ],
        explicit_lyrics: album.explicit_lyrics ?? false,
        type:
          album.record_type === "ep"
            ? "EP"
            : album.record_type === "single"
              ? "SINGLE"
              : "ALBUM",
      })),
      artists: (restCharts.artists?.data ?? []).map((artist) => ({
        id: artist.id.toString(),
        name: artist.name ?? "",
        picture: artist.picture_medium ?? null,
      })),
      playlists: (restCharts.playlists?.data ?? []).map((playlist) => ({
        id: playlist.id.toString(),
        title: playlist.title ?? "",
        picture: playlist.picture_medium ?? null,
        is_official: isOfficialDeezerAuthor(playlist.user?.name ?? ""),
        nb_tracks: playlist.nb_tracks ?? 0,
        description: null,
      })),
    };

    return mappedResponse;
  } catch (error) {
    const message = error instanceof Error ? error.message : String(error);
    throw new Error(`Error obteniendo los Charts: "${message}"`);
  }
};

export const getGenres = async (): Promise<Genre[]> => {
  const genres = await deezerPublic.getGenres();

  const mappedGenres: Genre[] = genres.data.map((genre) => {
    const mappedGenre: Genre = {
      id: genre.id.toString(),
      name: genre.name ?? "",
      picture: genre.picture ?? "",
    };
    return mappedGenre;
  });

  return mappedGenres;
};

/** Filas de la lista de géneros del canal de "Todos los géneros". */
export interface GwGenreRow {
  id: string;
  name: string;
  target?: string;
  /** URL de la portada del canal, construida a partir de `image_linked_item`. */
  image?: string;
}

/** Portadas del CDN de Deezer vía la utilidad compartida de `deezer-gw`. */
const buildGwPictureUrl = (
  picture: GwPicture | undefined,
  size = 500,
): string | undefined => buildPictureCdnUrl(picture, size) ?? undefined;

export const getGenresGw = async (): Promise<GwGenreRow[]> => {
  const client = createDeezerGwClient({
    arl: DEEZER_ARL,
    proxy: { wrapRequests: true },
  });

  const page = await client.pageGet({
    PAGE: "channels/module/83718b7b-5503-4062-b8b9-3530e2e2cefa",
    SUPPORT: DEFAULT_PAGE_SUPPORT,
  });

  const rows: GwGenreRow[] = [];

  for (const section of page.sections ?? []) {
    for (const item of section.items ?? []) {
      if (item.type !== "channel") continue;

      rows.push({
        id: item.id,
        name: item.title ?? (item.data as { name?: string }).name ?? "",
        target: item.target,
        image: buildGwPictureUrl(item.image_linked_item, 250),
      });
    }
  }

  return rows;
};

/** Filas del módulo "100% para ti" (playlists de un solo artista). */
export interface GwArtist100Row {
  id: string;
  title: string;
  subtitle?: string;
  target?: string;
  /** URL de la portada, construida a partir de `PLAYLIST_PICTURE`. */
  image?: string;
}

export const getArtist100Gw = async (): Promise<GwArtist100Row[]> => {
  const client = createDeezerGwClient({
    arl: DEEZER_ARL,
    proxy: { wrapRequests: true },
  });

  const page = await client.pageGet({
    PAGE: "channels/module/03903603-87a7-4db3-ac18-1b276b9f7d13",
    SUPPORT: DEFAULT_PAGE_SUPPORT,
  });

  const rows: GwArtist100Row[] = [];

  for (const section of page.sections ?? []) {
    for (const item of section.items ?? []) {
      if (item.type !== "playlist") continue;

      const data = item.data as GwPlaylist;
      rows.push({
        id: item.id,
        title: item.title ?? data.TITLE ?? "",
        subtitle: item.subtitle,
        target: item.target,
        image: buildGwPictureUrl(
          data.PLAYLIST_PICTURE
            ? { md5: data.PLAYLIST_PICTURE, type: data.PICTURE_TYPE }
            : undefined,
        ),
      });
    }
  }

  return rows;
};

export const getGenre = async (genreId: string): Promise<Genre> => {
  const genre = await deezerPublic.getGenre(genreId);

  return {
    id: genre.id.toString(),
    name: genre.name ?? "",
    picture: genre.picture_big ?? genre.picture ?? "",
  };
};

export const getGenreChart = async (
  genreId: string,
): Promise<{
  tracks: Track[];
  albums: Album[];
  playlists: Playlist[];
  artists: Artist[];
}> => {
  const restCharts = await deezerPublic.getChart(genreId);

  const mappedResponse: {
    tracks: Track[];
    albums: Album[];
    playlists: Playlist[];
    artists: Artist[];
  } = {
    albums: (restCharts.albums?.data ?? []).map((album) => ({
      id: album.id.toString(),
      title: album.title ?? "",
      cover: album.cover_medium ?? null,
      artists: [
        {
          id: album.artist?.id.toString() ?? "",
          name: album.artist?.name ?? "",
          picture: null,
        },
      ],
      explicit_lyrics: album.explicit_lyrics ?? false,
      type:
        album.record_type === "ep"
          ? "EP"
          : album.record_type === "single"
            ? "SINGLE"
            : "ALBUM",
    })),
    artists: (restCharts.artists?.data ?? []).map((artist) => ({
      id: artist.id.toString(),
      name: artist.name ?? "",
      picture: artist.picture_medium ?? null,
    })),
    playlists: (restCharts.playlists?.data ?? []).map((playlist) => ({
      id: playlist.id.toString(),
      title: playlist.title ?? "",
      picture: playlist.picture_medium ?? null,
      is_official: isOfficialDeezerAuthor(playlist.user?.name ?? ""),
      nb_tracks: playlist.nb_tracks ?? 0,
      description: null,
    })),
    tracks: await Promise.all(
      restCharts.tracks.data.slice(0, 6).map(async (track) => {
        const data = await deezerPublic.getTrack(track.id);

        const artists = data.contributors ?? [];

        return {
          id: data.id.toString(),
          title: data.title ?? "",
          album: {
            id: data.album?.id.toString() ?? "",
            name: data.album?.title ?? "",
            cover: data.album?.cover_medium ?? null,
          },
          artists: artists.map((artist) => ({
            id: artist.id.toString(),
            name: artist.name ?? "",
            picture: artist.picture_medium ?? null,
          })),
          duration: data.duration ?? 0,
          explicit_lyrics: data.explicit_lyrics ?? false,
          isrc: data.isrc ?? null,
        };
      }),
    ),
  };

  return mappedResponse;
};

export const getRecomendations = async (): Promise<Recomendations> => {
  const recomendations = await deezer.getRecommendations({
    artistPlaylistsFirst: 10,
    artistsFirst: 10,
    hotTracksLimit: 10,
    newReleasesFirst: 20,
    playlistsFirst: 10,
  });

  const recommendations = recomendations?.recommendations;

  if (!recommendations) {
    throw new Error("No se pudieron obtener las recomendaciones");
  }

  const mappedRecomendations: Recomendations = {
    artists: (recommendations.artists?.edges ?? []).map(({ node }) => ({
      id: node!.id,
      name: node!.name,
      picture: node!.picture?.urls[0] ?? null,
    })),
    artistsPlaylists: (recommendations.artistPlaylists?.edges ?? []).map(
      ({ node }) => ({
        id: node!.id,
        picture: node!.picture?.urls[0] ?? null,
        is_official: isOfficialDeezerAuthor(node!.owner?.name ?? ""),
        nb_tracks: node!.estimatedTracksCount,
        title: node!.title,
        description: node!.description,
      }),
    ),
    tracks: (recommendations.hotTracks ?? []).map((track) => ({
      id: track.id,
      title: track.title,
      album: {
        id: track.album?.id ?? "",
        name: track.album?.displayTitle ?? "",
        cover: track.album?.cover?.urls[0] ?? "",
      },
      artists: track.contributors.edges.map(({ node }) => ({
        id: node.id,
        name: node.name,
        picture: node.picture?.urls[0] ?? null,
      })),
      duration: track.duration,
      explicit_lyrics: track.isExplicit,
      isrc: track.ISRC ?? null,
    })),
    newReleases: (recommendations.newReleases?.edges ?? []).map(({ node }) => {
      const release = node!;

      return {
        id: release.id,
        title: release.displayTitle,
        cover: release.cover?.urls[0] ?? null,
        artists: (release.contributors?.edges ?? []).map(
          ({ node: artist }) => ({
            id: artist.id,
            name: artist.name,
            picture: null,
          }),
        ),
        explicit_lyrics: release.isExplicit ?? false,
        type:
          release.type === "EP"
            ? "EP"
            : release.type === "SINGLES"
              ? "SINGLE"
              : "ALBUM",
      };
    }),
    playlists: recomendations.recommendations.playlists.edges.map(
      (playlist) => {
        const node = playlist.node!;

        return {
          id: node.id,
          title: node.title,
          description: node.description ?? null,
          is_official: isOfficialDeezerAuthor(node.owner!.name),
          nb_tracks: node.estimatedTracksCount,
          picture: node.picture!.urls[0] ?? null,
        };
      },
    ),
  };

  return mappedRecomendations;
};

export const getTrackMix = async (
  _trackIds: string[],
  _limit?: number,
): Promise<Track[]> => {
  throw new Error("getTrackMix no implementado");
};

export const getArtistMix = async (
  _artistIds: string[],
  _limit?: number,
): Promise<Track[]> => {
  throw new Error("getArtistMix no implementado");
};

export const getSimilarTracks = async (
  _trackId: string,
  _nb?: number,
): Promise<Track[]> => {
  throw new Error("getSimilarTracks no implementado");
};
