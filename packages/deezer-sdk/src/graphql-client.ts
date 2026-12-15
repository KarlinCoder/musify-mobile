import axios, { type AxiosInstance } from "axios";
import { print } from "graphql";
import type { TypedDocumentNode } from "@graphql-typed-document-node/core";
import {
  GetAlbumDocument,
  GetArtistDocument,
  GetArtistMixDocument,
  GetChartsDocument,
  GetPlaylistDocument,
  GetRecommendationsDocument,
  GetSimilarArtistsDocument,
  GetTrackDocument,
  type GetAlbumQuery,
  type GetAlbumQueryVariables,
  type GetArtistMixQuery,
  type GetArtistMixQueryVariables,
  type GetArtistQuery,
  type GetArtistQueryVariables,
  type GetChartsQuery,
  type GetChartsQueryVariables,
  type GetPlaylistQuery,
  type GetPlaylistQueryVariables,
  type GetRecommendationsQuery,
  type GetRecommendationsQueryVariables,
  type GetSimilarArtistsQuery,
  type GetSimilarArtistsQueryVariables,
  type GetTrackQuery,
  type GetTrackQueryVariables,
} from "./definitions";
import { DeezerError } from "./errors";

const PROXY_URL = "https://musify-proxy.api.karlincoder.com";
const AUTH_URL = "https://auth.deezer.com/login/arl?jo=p&rto=c&i=c";
const API_URL = "https://pipe.deezer.com/api";

function decodeBase64Url(input: string): string {
  const alphabet =
    "ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz0123456789+/";

  let buffer = 0;
  let bits = 0;
  let output = "";

  for (const char of input.replace(/=+$/, "")) {
    const value = alphabet.indexOf(char);

    if (value === -1) continue;

    buffer = (buffer << 6) | value;
    bits += 6;

    if (bits >= 8) {
      bits -= 8;
      output += String.fromCharCode((buffer >> bits) & 0xff);
    }
  }

  return output;
}

function decodeExp(jwt: string): number | null {
  try {
    const payload = jwt.split(".")[1];
    if (!payload) return null;

    const claims: {
      userId: string;
      scopes: string[];
      exp: number;
      iat: number;
    } = JSON.parse(decodeBase64Url(payload));

    return claims?.exp ?? null;
  } catch {
    return null;
  }
}

function maskJwt(jwt: string): string {
  if (jwt.length <= 24) return "***";

  return `${jwt.slice(0, 12)}...${jwt.slice(-6)} (${jwt.length} chars)`;
}

/** Envuelve una URL absoluta en el proxy de Musify (mismo formato que `shared`). */
function wrapUrl(url: string): string {
  return `${PROXY_URL}/?url=${encodeURIComponent(url)}`;
}

/**
 * Mismo contrato que `ProxyOptions` de `shared`. Se declara aquí para no
 * añadir la dependencia al paquete.
 */
export interface DeezerClientProxyOptions {
  /** Envuelve cada request HTTP en el proxy de Musify. Por defecto `true`. */
  wrapRequests?: boolean;
  /** Proxy HTTP extra opcional. */
  extraProxy?: string;
}

export interface DeezerClientOptions {
  showLogs?: boolean;
  proxy?: DeezerClientProxyOptions;
}

export class DeezerClient {
  private jwt = "";
  private jwtExpiresAt: number | null = null;
  private authLock: Promise<void> = Promise.resolve();
  private http: AxiosInstance;

  private readonly refreshMarginSeconds = 30;
  private readonly logPayloads: boolean;

  /** Adaptador WHATWG fetch que usa el mismo http client. */
  fetch: typeof fetch;

  /** Código HTTP de la última respuesta de `pipe.deezer.com` (útil en debug). */
  lastResponseStatus: number | null = null;

  constructor(
    private readonly arl: string,
    options: DeezerClientOptions = { showLogs: true },
  ) {
    if (!arl?.trim()) {
      throw new Error(
        "No se proporcionó ARL. Pasa la credencial como primer parámetro.",
      );
    }

    this.logPayloads = options.showLogs ?? false;
    this.http = axios.create({
      validateStatus: () => true,
    });

    // Sin `proxy` se conserva el comportamiento histórico (siempre envolver).
    const wrapRequests = options.proxy
      ? options.proxy.wrapRequests !== false
      : true;

    this.http.interceptors.request.use((config) => {
      if (wrapRequests && config.url && /^https?:\/\//.test(config.url)) {
        config.url = wrapUrl(config.url);
      }
      return config;
    });

    this.fetch = async (input, init) => {
      const url =
        typeof input === "string"
          ? input
          : input instanceof URL
            ? input.toString()
            : input.url;

      const headers: Record<string, string> = {};
      if (init?.headers) {
        new Headers(init.headers).forEach((value, key) => {
          headers[key] = value;
        });
      }

      const response = await this.http.request<string>({
        url,
        method: init?.method ?? "GET",
        headers,
        data: init?.body,
        responseType: "text",
      });

      const contentType = response.headers["content-type"];

      return new Response(response.data, {
        status: response.status,
        statusText: response.statusText,
        headers: {
          "Content-Type":
            typeof contentType === "string" ? contentType : "application/json",
        },
      });
    };
  }

  get jwtTtlSeconds(): number {
    if (!this.jwt || this.jwtExpiresAt === null) return 0;
    return Math.max(0, Math.floor(this.jwtExpiresAt - Date.now() / 1000));
  }

  private invalidateJwt(): void {
    this.jwt = "";
    this.jwtExpiresAt = null;
  }

  private hasValidJwt(): boolean {
    if (!this.jwt || this.jwtExpiresAt === null) return false;
    const now = Date.now() / 1000;
    return now < this.jwtExpiresAt - this.refreshMarginSeconds;
  }

  async getJwt(): Promise<string> {
    if (this.hasValidJwt()) {
      console.log(`🔑 JWT cacheado — quedan ${this.jwtTtlSeconds}s`);
      return this.jwt;
    }

    const currentLock = this.authLock;
    let releaseLock: () => void = () => {};
    this.authLock = new Promise((resolve) => {
      releaseLock = resolve;
    });

    try {
      await currentLock;

      if (this.hasValidJwt()) {
        console.log(`🔑 JWT cacheado — quedan ${this.jwtTtlSeconds}s`);
        return this.jwt;
      }

      const authStart = performance.now();
      const { data } = await this.http.post(AUTH_URL, null, {
        headers: {
          "Content-Type": "application/json",
          Cookie: `arl=${this.arl}`,
        },
      });

      if (!data?.jwt) throw new Error("Deezer Auth Error: No JWT received");

      this.jwt = data.jwt;
      this.jwtExpiresAt = decodeExp(this.jwt);

      const exp =
        this.jwtExpiresAt === null
          ? "sin `exp`, no se cachea (se pedirá uno por petición)"
          : `exp en ${this.jwtTtlSeconds}s`;

      console.log(
        `🔑 JWT obtenido en ${(performance.now() - authStart).toFixed(0)}ms — ` +
          `${maskJwt(this.jwt)}, ${exp}`,
      );

      return this.jwt;
    } catch (error) {
      // Un fallo de auth no debe dejar un token a medias cacheado.
      this.invalidateJwt();

      if (error instanceof Error) {
        throw new Error("Error obteniendo el JWT: " + error.message);
      }

      throw new Error("Error obteniendo el JWT: " + String(error));
    } finally {
      releaseLock();
    }
  }

  /**
   * Devuelve el header `Authorization` listo para usar, renovando el JWT si
   * hace falta (usa la caché y el refresh de `getJwt`).
   */
  async getAuthorizationHeader(): Promise<string> {
    return `Bearer ${await this.getJwt()}`;
  }

  /**
   * Ejecuta un documento y devuelve su `data`, replicando el criterio de
   * `deezer.ts`: si Deezer devuelve datos parciales junto a errores de
   * resolución, se usan los datos y solo se lanza si no queda nada útil.
   */
  private async runDocument<TData>(
    document: TypedDocumentNode<TData, any>,
    variables: object,
    errorMessage: string,
  ): Promise<TData> {
    const body = (await this.run(
      print(document),
      variables as Record<string, unknown>,
    )) as { data?: TData | null; errors?: Array<{ message?: string }> } | null;

    const data = body?.data;

    if (
      data &&
      typeof data === "object" &&
      Object.values(data).some((value) => value != null)
    ) {
      if (body?.errors?.length) {
        const messages = body.errors
          .map((item) => item.message)
          .filter(Boolean)
          .join("; ");

        if (messages) console.warn(`⚠️ pipe.deezer.com: ${messages}`);
      }

      return data;
    }

    throw new DeezerError(errorMessage);
  }

  async run(
    query: string,
    variables: Record<string, unknown> = {},
    isRetry = false,
  ): Promise<unknown> {
    const jwt = await this.getJwt();

    let response;
    try {
      response = await this.http.post(
        API_URL,
        { query, variables },
        {
          headers: {
            Authorization: `Bearer ${jwt}`,
            "Content-Type": "application/json",
          },
        },
      );
    } catch (error) {
      throw new Error(
        `Fallo enviando la query a pipe.deezer.com: ${error instanceof Error ? error.message : String(error)}`,
      );
    }

    const { data, status } = response;

    this.lastResponseStatus = status;

    if (this.logPayloads) {
      console.log(JSON.stringify({ status, data }, null, 2));
    }

    // Deezer puede invalidar el token antes de su `exp`. En ese caso se
    // descarta, se renueva y se reintenta una unica vez.
    if ((status === 401 || status === 403) && !isRetry) {
      console.warn(
        `⚠️  ${API_URL} respondió ${status} — renovando JWT y reintentando`,
      );
      this.invalidateJwt();

      return this.run(query, variables, true);
    }

    return data;
  }

  /* ------------------------- Entidades de Deezer ------------------------ */
  // Equivalentes a las funciones de `deezer.ts`, pero usando el ARL y el
  // proxy de esta instancia en vez del singleton de ese módulo.

  async getTrack(
    variables: GetTrackQueryVariables,
  ): Promise<GetTrackQuery["track"]> {
    const { track } = await this.runDocument<GetTrackQuery>(
      GetTrackDocument,
      variables,
      "Error obteniendo la canción",
    );

    return track;
  }

  async getAlbum(
    variables: GetAlbumQueryVariables,
  ): Promise<GetAlbumQuery["album"]> {
    const { album } = await this.runDocument<GetAlbumQuery>(
      GetAlbumDocument,
      variables,
      "Error obteniendo el álbum",
    );

    return album;
  }

  async getArtist(
    variables: GetArtistQueryVariables,
  ): Promise<GetArtistQuery["artist"]> {
    const { artist } = await this.runDocument<GetArtistQuery>(
      GetArtistDocument,
      variables,
      "Error obteniendo el artista",
    );

    return artist;
  }

  async getSimilarArtists(
    variables: GetSimilarArtistsQueryVariables,
  ): Promise<GetSimilarArtistsQuery["artist"]> {
    const { artist } = await this.runDocument<GetSimilarArtistsQuery>(
      GetSimilarArtistsDocument,
      variables,
      "Error obteniendo los artistas similares",
    );

    return artist;
  }

  async getArtistMix(
    variables: GetArtistMixQueryVariables,
  ): Promise<GetArtistMixQuery["artistMix"]> {
    const { artistMix } = await this.runDocument<GetArtistMixQuery>(
      GetArtistMixDocument,
      variables,
      "Error obteniendo el mix de artistas",
    );

    return artistMix;
  }

  async getPlaylist(
    variables: GetPlaylistQueryVariables,
  ): Promise<GetPlaylistQuery["playlist"]> {
    const { playlist } = await this.runDocument<GetPlaylistQuery>(
      GetPlaylistDocument,
      variables,
      "Error obteniendo la playlist",
    );

    return playlist;
  }

  async getCharts(
    variables: GetChartsQueryVariables = {},
  ): Promise<GetChartsQuery["charts"]> {
    const { charts } = await this.runDocument<GetChartsQuery>(
      GetChartsDocument,
      variables,
      "Error obteniendo las listas de éxitos",
    );

    return charts;
  }

  async getRecommendations(
    variables: GetRecommendationsQueryVariables = {},
  ): Promise<GetRecommendationsQuery["me"]> {
    const { me } = await this.runDocument<GetRecommendationsQuery>(
      GetRecommendationsDocument,
      variables,
      "Error obteniendo las recomendaciones",
    );

    return me;
  }
}

/**
 * Crea un cliente. El ARL es obligatoria y es la credencial de la sesión.
 *
 *   const client = createDeezerClient(process.env.DEEZER_ARL);
 *   await client.run(print(getArtist), { artistId: "416239" });
 */
export function createDeezerClient(
  arl: string,
  options: DeezerClientOptions = {},
): DeezerClient {
  if (!arl?.trim()) {
    throw new Error("ARL no proporcionado. Pasa la credencial como parámetro.");
  }

  return new DeezerClient(arl.trim(), options);
}

/**
 * Alias histórico del cliente de autenticación (`createDeezerClient`): el
 * cliente solo gestiona el ARL/JWT y expone los métodos de entidad.
 */
export const createDeezerAuthClient = createDeezerClient;

export type DeezerAuthClientOptions = DeezerClientOptions;
