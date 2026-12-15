import type { AuthContext, DownloadTrack, DownloadAlbum, DownloadPlaylist, ProxyOptions } from "./types";
import { wrapWithProxy } from "shared";

const USER_AGENT = "Deezer/5.30.230 (Android 13; SM-G991B)";
const PIPE_ENDPOINT = "https://pipe.deezer.com/api";

/**
 * Crea un cliente GraphQL autenticado para metadata
 */
function createMetadataClient(auth: AuthContext, options: ProxyOptions = { useProxy: true }) {
  const { useProxy, extraProxy } = options;
  const jar = new Map(auth.cookies);

  const applyProxy = (url: string) => (useProxy ? wrapWithProxy(url, extraProxy) : url);

  const fetch = async (url: string, init: RequestInit = {}): Promise<Response> => {
    const headers = new Headers(init.headers);
    headers.set("Cookie", [...jar].map(([k, v]) => `${k}=${v}`).join("; "));
    headers.set("Authorization", `Bearer ${auth.apiToken}`);
    headers.set("User-Agent", USER_AGENT);
    headers.set("Accept", "application/json");
    headers.set("Content-Type", "application/json");

    const response = await fetch(applyProxy(url), {
      ...init,
      headers,
      credentials: "include",
    });

    const setCookie = response.headers.get("set-cookie");
    if (setCookie) {
      for (const raw of setCookie.split(",")) {
        const [pair] = raw.split(";");
        const i = pair.indexOf("=");
        if (i > 0) {
          jar.set(pair.slice(0, i).trim(), pair.slice(i + 1).trim());
        }
      }
    }

    return response;
  };

  return {
    async request<TData>(query: string, variables: Record<string, unknown> = {}): Promise<TData> {
      const response = await fetch(PIPE_ENDPOINT, {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
        },
        body: JSON.stringify({ query, variables }),
      });

      if (!response.ok) {
        throw new Error(`GraphQL request failed: ${response.status}`);
      }

      const data = await response.json() as {
        data?: TData;
        errors?: Array<{ message: string }>;
      };

      if (data.errors?.length) {
        throw new Error(data.errors.map(e => e.message).join("; "));
      }

      return data.data as TData;
    },
  };
}

/**
 * Fragmento común para track (deemix style)
 */
const TRACK_FRAGMENT = `
  fragment TrackData on Track {
    SNG_ID
    SNG_TITLE
    ART_ID
    ART_NAME
    ALB_ID
    ALB_TITLE
    ALB_PICTURE
    MD5_ORIGIN
    TRACK_TOKEN
    FALLBACK { SNG_ID }
    FILESIZE_MP3_128
    FILESIZE_MP3_320
    FILESIZE_FLAC
    MEDIA_VERSION
    DURATION
    ISRC
  }
`;

/**
 * Obtiene metadata de un track (via GraphQL pipe.deezer.com)
 */
export async function getTrackData(
  auth: AuthContext,
  trackId: number,
  options: ProxyOptions = { useProxy: true }
): Promise<DownloadTrack> {
  const client = createMetadataClient(auth, options);

  const query = `
    ${TRACK_FRAGMENT}
    query GetTrack($id: ID!) {
      track(id: $id) {
        ...TrackData
      }
    }
  `;

  const res = await client.request<{ track: DownloadTrack }>(query, { id: trackId });

  if (!res.track) {
    throw new Error(`Track ${trackId} no encontrado`);
  }

  return res.track;
}

/**
 * Obtiene tracks de un álbum
 */
export async function getAlbumTracks(
  auth: AuthContext,
  albumId: number,
  options: ProxyOptions = { useProxy: true }
): Promise<DownloadTrack[]> {
  const client = createMetadataClient(auth, options);

  const query = `
    ${TRACK_FRAGMENT}
    query GetAlbum($id: ID!) {
      album(id: $id) {
        ALB_ID
        ALB_TITLE
        ART_ID
        ART_NAME
        ALB_PICTURE
        SONGS { data { ...TrackData } }
      }
    }
  `;

  const res = await client.request<{ album: DownloadAlbum }>(query, { id: albumId });

  if (!res.album?.SONGS?.data) {
    throw new Error(`Álbum ${albumId} no encontrado o sin tracks`);
  }

  return res.album.SONGS.data;
}

/**
 * Obtiene tracks de una playlist
 */
export async function getPlaylistTracks(
  auth: AuthContext,
  playlistId: number,
  options: ProxyOptions = { useProxy: true }
): Promise<DownloadTrack[]> {
  const client = createMetadataClient(auth, options);

  const query = `
    ${TRACK_FRAGMENT}
    query GetPlaylist($id: ID!) {
      playlist(id: $id) {
        PLAYLIST_ID
        TITLE
        DESCRIPTION
        PICTURE
        tracks { data { ...TrackData } }
      }
    }
  `;

  const res = await client.request<{ playlist: DownloadPlaylist }>(query, { id: playlistId });

  if (!res.playlist?.tracks?.data) {
    throw new Error(`Playlist ${playlistId} no encontrada o sin tracks`);
  }

  return res.playlist.tracks.data;
}

/**
 * Obtiene info básica de álbum (para artwork/nombre)
 */
export async function getAlbumInfo(
  auth: AuthContext,
  albumId: number,
  options: ProxyOptions = { useProxy: true }
): Promise<Pick<DownloadAlbum, "ALB_ID" | "ALB_TITLE" | "ART_ID" | "ART_NAME" | "ALB_PICTURE">> {
  const client = createMetadataClient(auth, options);

  const query = `
    query GetAlbumInfo($id: ID!) {
      album(id: $id) {
        ALB_ID
        ALB_TITLE
        ART_ID
        ART_NAME
        ALB_PICTURE
      }
    }
  `;

  const res = await client.request<{ album: DownloadAlbum }>(query, { id: albumId });

  if (!res.album) {
    throw new Error(`Álbum ${albumId} no encontrado`);
  }

  return res.album;
}

/**
 * Obtiene info básica de playlist
 */
export async function getPlaylistInfo(
  auth: AuthContext,
  playlistId: number,
  options: ProxyOptions = { useProxy: true }
): Promise<Pick<DownloadPlaylist, "PLAYLIST_ID" | "TITLE" | "DESCRIPTION" | "PICTURE">> {
  const client = createMetadataClient(auth, options);

  const query = `
    query GetPlaylistInfo($id: ID!) {
      playlist(id: $id) {
        PLAYLIST_ID
        TITLE
        DESCRIPTION
        PICTURE
      }
    }
  `;

  const res = await client.request<{ playlist: DownloadPlaylist }>(query, { id: playlistId });

  if (!res.playlist) {
    throw new Error(`Playlist ${playlistId} no encontrada`);
  }

  return res.playlist;
}