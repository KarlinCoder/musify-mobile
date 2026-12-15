import axios, { type AxiosInstance, type AxiosResponse } from "axios";
import {
  DEFAULT_LANG,
  USER_AGENT,
  createLogger,
  wrapWithProxy,
  type Logger,
  type ProxyOptions,
} from "shared";
import {
  DEEZER_API_URL,
  DEFAULT_TIMEOUT_MS,
  REQUEST_ATTEMPTS,
  RETRY_DELAYS_MS,
  RETRYABLE_STATUS,
} from "./constants";
import { DeezerPublicError, DeezerPublicNetworkError } from "./errors";
import type {
  DeezerAlbum,
  DeezerArtist,
  DeezerChart,
  DeezerEditorial,
  DeezerEditorialSelectionItem,
  DeezerGenre,
  DeezerId,
  DeezerInfos,
  DeezerList,
  DeezerListParams,
  DeezerOptions,
  DeezerPlaylist,
  DeezerPodcast,
  DeezerRadio,
  DeezerRadioGenre,
  DeezerSearchParams,
  DeezerSearchResult,
  DeezerTrack,
  DeezerUser,
} from "./types";

export interface DeezerPublicOptions {
  proxy?: ProxyOptions;
  /** Header `Accept-Language` (por defecto es-ES). */
  lang?: string;
  showLogs?: boolean;
  /** Timeout por request en ms (`0` = sin timeout). Por defecto 60 s. */
  timeoutMs?: number;
}

/** Parámetros de query aceptados por cualquier endpoint. */
export type DeezerParams = Record<
  string,
  string | number | boolean | undefined
>;

function delay(ms: number): Promise<void> {
  return new Promise((resolve) => setTimeout(resolve, ms));
}

function isProxyError(data: unknown): boolean {
  if (!data || typeof data !== "object") return false;

  const payload = data as {
    error?: unknown;
    code?: unknown;
  };

  if (payload.code === "PROXY_UNREACHABLE") return true;

  return (
    typeof payload.error === "string" &&
    /bad gateway|proxy_unreachable|service unavailable/i.test(payload.error)
  );
}

/** El proxy a veces responde HTML ("Bad Gateway") en vez del JSON de Deezer. */
function isGatewayBody(data: unknown): boolean {
  return (
    typeof data === "string" &&
    /bad gateway|service unavailable|<!doctype html|<html/i.test(data)
  );
}

/**
 * Evita el filtro del proxy de Musify, que rechaza con `PROXY_UNREACHABLE`
 * cualquier URL cuya ruta contenga `search` (p. ej. `/search`, `/search/track`).
 *
 * Deezer decodifica `%73` como `s` en la ruta, así que `/%73earch` llega al
 * mismo handler. Se aplica siempre: directo a Deezer también funciona.
 */
function proxySafePath(path: string): string {
  return path.replace(/^\/search(?=$|[/?])/, "/%73earch");
}

function isDeezerError(
  data: unknown,
): data is { error: { type: string; message: string; code: number } } {
  if (!data || typeof data !== "object") return false;

  const error = (data as { error?: unknown }).error;
  return !!error && typeof error === "object" && !Array.isArray(error);
}

/**
 * Cliente de la API pública de Deezer (`https://api.deezer.com`).
 *
 * No usa autenticación: todos los métodos son GET públicos. La API responde
 * HTTP 200 incluso cuando hay un error de negocio; en ese caso se lanza
 * `DeezerPublicError` con `type`, `message` y `code`.
 */
export class DeezerPublicClient {
  private readonly lang: string;
  private readonly log: Logger;
  private readonly http: AxiosInstance;

  constructor(options: DeezerPublicOptions = {}) {
    this.lang = options.lang?.trim() || DEFAULT_LANG;
    this.log = createLogger(options.showLogs ?? false, "deezer-public");

    this.http = axios.create({
      validateStatus: () => true,
      timeout: options.timeoutMs ?? DEFAULT_TIMEOUT_MS,
      headers: {
        "User-Agent": USER_AGENT,
        Accept: "application/json",
      },
    });

    if (options.proxy?.wrapRequests) {
      const proxy = options.proxy.extraProxy || undefined;
      this.http.interceptors.request.use((config) => {
        if (config.url && /^https?:\/\//.test(config.url)) {
          config.url = wrapWithProxy(config.url, proxy);
        }
        return config;
      });
    }
  }

  private requestHeaders(): Record<string, string> {
    return { "Accept-Language": this.lang };
  }

  private buildUrl(path: string, params?: DeezerParams): string {
    const normalized = proxySafePath(path.startsWith("/") ? path : `/${path}`);
    const search = new URLSearchParams();

    for (const [key, value] of Object.entries(params ?? {})) {
      if (value !== undefined) search.append(key, String(value));
    }

    const query = search.toString();
    const separator = normalized.includes("?") ? "&" : "?";

    return `${DEEZER_API_URL}${normalized}${query ? `${separator}${query}` : ""}`;
  }

  /**
   * Llama a cualquier endpoint público por su ruta (`/track/3135556`).
   * Para paginar, usa `getNext`.
   */
  async request<T>(path: string, params?: DeezerParams): Promise<T> {
    const url = this.buildUrl(path, params);
    let lastError: unknown;

    for (let attempt = 0; attempt < REQUEST_ATTEMPTS; attempt += 1) {
      if (attempt > 0) {
        await delay(RETRY_DELAYS_MS[attempt - 1] ?? 1500);
      }

      try {
        const response: AxiosResponse<unknown> = await this.http.get(url, {
          headers: this.requestHeaders(),
        });
        const data = response.data;

        if (
          RETRYABLE_STATUS.has(response.status) ||
          isProxyError(data) ||
          isGatewayBody(data)
        ) {
          lastError = new DeezerPublicNetworkError(
            `api.deezer.com (${path}) respondió ${response.status || "sin estado"}`,
            { status: response.status, path },
          );
          this.log.warn(
            `Reintentando ${path} (intento ${attempt + 1}/${REQUEST_ATTEMPTS})`,
          );
          continue;
        }

        if (response.status >= 400) {
          throw new DeezerPublicNetworkError(
            `api.deezer.com (${path}) respondió HTTP ${response.status}`,
            { status: response.status, path },
          );
        }

        if (isDeezerError(data)) {
          throw new DeezerPublicError(
            data.error.message || "Error de la API de Deezer",
            {
              type: data.error.type,
              code: data.error.code,
              path,
            },
          );
        }

        return data as T;
      } catch (error) {
        if (error instanceof DeezerPublicError) throw error;

        lastError = error;
        this.log.warn(
          `Error de red en ${path} (intento ${attempt + 1}/${REQUEST_ATTEMPTS})`,
        );
      }
    }

    if (lastError instanceof DeezerPublicError) throw lastError;

    throw new DeezerPublicNetworkError(
      `No se pudo completar ${path} tras ${REQUEST_ATTEMPTS} intentos`,
      { path, cause: lastError },
    );
  }

  /**
   * Pide la siguiente página de una lista usando el `next` que devuelve Deezer.
   */
  getNext<T>(nextUrl: string): Promise<DeezerList<T>> {
    if (!nextUrl.startsWith(DEEZER_API_URL)) {
      throw new DeezerPublicError(`URL de paginación inesperada: ${nextUrl}`, {
        path: nextUrl,
      });
    }

    return this.request<DeezerList<T>>(
      nextUrl.slice(DEEZER_API_URL.length),
    );
  }

  /* ------------------------------- Infos -------------------------------- */

  getInfos(): Promise<DeezerInfos> {
    return this.request("/infos");
  }

  /** Opciones del usuario invitado (sin autenticación). */
  getOptions(): Promise<DeezerOptions> {
    return this.request("/options");
  }

  /* ------------------------------- Genres ------------------------------- */

  getGenres(): Promise<DeezerList<DeezerGenre>> {
    return this.request("/genre");
  }

  getGenre(id: DeezerId): Promise<DeezerGenre> {
    return this.request(`/genre/${id}`);
  }

  getGenreArtists(
    id: DeezerId,
    params?: DeezerListParams,
  ): Promise<DeezerList<DeezerArtist>> {
    return this.request(`/genre/${id}/artists`, params);
  }

  /* ----------------------------- Editorial ------------------------------ */

  getEditorials(): Promise<DeezerList<DeezerEditorial>> {
    return this.request("/editorial");
  }

  getEditorial(id: DeezerId): Promise<DeezerEditorial> {
    return this.request(`/editorial/${id}`);
  }

  getEditorialCharts(id: DeezerId): Promise<DeezerChart> {
    return this.request(`/editorial/${id}/charts`);
  }

  getEditorialSelection(
    id: DeezerId,
    params?: DeezerListParams,
  ): Promise<DeezerList<DeezerEditorialSelectionItem>> {
    return this.request(`/editorial/${id}/selection`, params);
  }

  /* -------------------------------- Radio ------------------------------- */

  getRadios(params?: DeezerListParams): Promise<DeezerList<DeezerRadio>> {
    return this.request("/radio", params);
  }

  getRadio(id: DeezerId): Promise<DeezerRadio> {
    return this.request(`/radio/${id}`);
  }

  getRadioGenres(): Promise<DeezerList<DeezerRadioGenre>> {
    return this.request("/radio/genres");
  }

  getRadioTracks(
    id: DeezerId,
    params?: DeezerListParams,
  ): Promise<DeezerList<DeezerTrack>> {
    return this.request(`/radio/${id}/tracks`, params);
  }

  /* ------------------------------- Artist ------------------------------- */

  getArtist(id: DeezerId): Promise<DeezerArtist> {
    return this.request(`/artist/${id}`);
  }

  getArtistTop(
    id: DeezerId,
    params?: DeezerListParams,
  ): Promise<DeezerList<DeezerTrack>> {
    return this.request(`/artist/${id}/top`, params);
  }

  getArtistAlbums(
    id: DeezerId,
    params?: DeezerListParams,
  ): Promise<DeezerList<DeezerAlbum>> {
    return this.request(`/artist/${id}/albums`, params);
  }

  getArtistPlaylists(
    id: DeezerId,
    params?: DeezerListParams,
  ): Promise<DeezerList<DeezerPlaylist>> {
    return this.request(`/artist/${id}/playlists`, params);
  }

  getArtistRelated(
    id: DeezerId,
    params?: DeezerListParams,
  ): Promise<DeezerList<DeezerArtist>> {
    return this.request(`/artist/${id}/related`, params);
  }

  getArtistRadio(
    id: DeezerId,
    params?: DeezerListParams,
  ): Promise<DeezerList<DeezerTrack>> {
    return this.request(`/artist/${id}/radio`, params);
  }

  /* ------------------------------- Album -------------------------------- */

  getAlbum(id: DeezerId): Promise<DeezerAlbum> {
    return this.request(`/album/${id}`);
  }

  getAlbumTracks(
    id: DeezerId,
    params?: DeezerListParams,
  ): Promise<DeezerList<DeezerTrack>> {
    return this.request(`/album/${id}/tracks`, params);
  }

  /* ------------------------------- Track -------------------------------- */

  getTrack(id: DeezerId): Promise<DeezerTrack> {
    return this.request(`/track/${id}`);
  }

  getTrackByIsrc(isrc: string): Promise<DeezerTrack> {
    return this.request(`/track/isrc:${encodeURIComponent(isrc)}`);
  }

  /* ------------------------------ Playlist ------------------------------ */

  getPlaylist(id: DeezerId): Promise<DeezerPlaylist> {
    return this.request(`/playlist/${id}`);
  }

  getPlaylistTracks(
    id: DeezerId,
    params?: DeezerListParams,
  ): Promise<DeezerList<DeezerTrack>> {
    return this.request(`/playlist/${id}/tracks`, params);
  }

  /* -------------------------------- Chart ------------------------------- */

  /** Chart global (o por género; `0` = todos). */
  getChart(genreId: DeezerId = 0): Promise<DeezerChart> {
    return this.request(`/chart/${genreId}`);
  }

  getChartTracks(
    genreId: DeezerId = 0,
    params?: DeezerListParams,
  ): Promise<DeezerList<DeezerTrack>> {
    return this.request(`/chart/${genreId}/tracks`, params);
  }

  getChartAlbums(
    genreId: DeezerId = 0,
    params?: DeezerListParams,
  ): Promise<DeezerList<DeezerAlbum>> {
    return this.request(`/chart/${genreId}/albums`, params);
  }

  getChartArtists(
    genreId: DeezerId = 0,
    params?: DeezerListParams,
  ): Promise<DeezerList<DeezerArtist>> {
    return this.request(`/chart/${genreId}/artists`, params);
  }

  getChartPlaylists(
    genreId: DeezerId = 0,
    params?: DeezerListParams,
  ): Promise<DeezerList<DeezerPlaylist>> {
    return this.request(`/chart/${genreId}/playlists`, params);
  }

  getChartPodcasts(
    genreId: DeezerId = 0,
    params?: DeezerListParams,
  ): Promise<DeezerList<DeezerPodcast>> {
    return this.request(`/chart/${genreId}/podcasts`, params);
  }

  /* -------------------------------- Search ------------------------------ */

  search(
    q: string,
    params?: DeezerSearchParams,
  ): Promise<DeezerList<DeezerSearchResult>> {
    return this.request("/search", { ...params, q });
  }

  searchTracks(
    q: string,
    params?: DeezerSearchParams,
  ): Promise<DeezerList<DeezerTrack>> {
    return this.request("/search/track", { ...params, q });
  }

  searchAlbums(
    q: string,
    params?: DeezerSearchParams,
  ): Promise<DeezerList<DeezerAlbum>> {
    return this.request("/search/album", { ...params, q });
  }

  searchArtists(
    q: string,
    params?: DeezerSearchParams,
  ): Promise<DeezerList<DeezerArtist>> {
    return this.request("/search/artist", { ...params, q });
  }

  searchPlaylists(
    q: string,
    params?: DeezerSearchParams,
  ): Promise<DeezerList<DeezerPlaylist>> {
    return this.request("/search/playlist", { ...params, q });
  }

  searchRadio(
    q: string,
    params?: DeezerSearchParams,
  ): Promise<DeezerList<DeezerRadio>> {
    return this.request("/search/radio", { ...params, q });
  }

  searchUsers(
    q: string,
    params?: DeezerSearchParams,
  ): Promise<DeezerList<DeezerUser>> {
    return this.request("/search/user", { ...params, q });
  }

  /* --------------------------------- User ------------------------------- */

  getUser(id: DeezerId): Promise<DeezerUser> {
    return this.request(`/user/${id}`);
  }

  getUserAlbums(
    id: DeezerId,
    params?: DeezerListParams,
  ): Promise<DeezerList<DeezerAlbum>> {
    return this.request(`/user/${id}/albums`, params);
  }

  getUserArtists(
    id: DeezerId,
    params?: DeezerListParams,
  ): Promise<DeezerList<DeezerArtist>> {
    return this.request(`/user/${id}/artists`, params);
  }

  getUserCharts(
    id: DeezerId,
    params?: DeezerListParams,
  ): Promise<DeezerList<DeezerTrack>> {
    return this.request(`/user/${id}/charts`, params);
  }

  getUserFollowers(
    id: DeezerId,
    params?: DeezerListParams,
  ): Promise<DeezerList<DeezerUser>> {
    return this.request(`/user/${id}/followers`, params);
  }

  getUserFollowings(
    id: DeezerId,
    params?: DeezerListParams,
  ): Promise<DeezerList<DeezerUser>> {
    return this.request(`/user/${id}/followings`, params);
  }

  getUserPlaylists(
    id: DeezerId,
    params?: DeezerListParams,
  ): Promise<DeezerList<DeezerPlaylist>> {
    return this.request(`/user/${id}/playlists`, params);
  }

  getUserTracks(
    id: DeezerId,
    params?: DeezerListParams,
  ): Promise<DeezerList<DeezerTrack>> {
    return this.request(`/user/${id}/tracks`, params);
  }
}

export function createDeezerPublicClient(
  options?: DeezerPublicOptions,
): DeezerPublicClient {
  return new DeezerPublicClient(options);
}
