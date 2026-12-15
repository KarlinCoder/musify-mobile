import axios, { type AxiosInstance, type AxiosResponse } from "axios";
import {
  CookieJar,
  DEFAULT_LANG,
  USER_AGENT,
  createLogger,
  wrapWithProxy,
  type Logger,
  type ProxyOptions,
} from "shared";
import {
  API_VERSION,
  AUTH_GATEAWAY_API,
  DEFAULT_PAGE_SUPPORT,
  DEFAULT_PAGE_VERSION,
  INPUT,
  WEB_ORIGIN,
} from "./constants";
import { GwAuthError, GwError, GwNetworkError } from "./errors";
import type {
  GwAlbum,
  GwArtist,
  GwEnvelope,
  GwErrorPayload,
  GwPageAlbumInput,
  GwPageAlbumResult,
  GwPageArtistInput,
  GwPageArtistResult,
  GwPageGetInput,
  GwPageGetResult,
  GwPagePlaylistInput,
  GwPagePlaylistResult,
  GwPageProfileInput,
  GwPageTrackInput,
  GwPageTrackResult,
  GwPageProfileResult,
  GwPageRadioInput,
  GwPageRadioResult,
  GwPageSearchInput,
  GwPageSearchResult,
  GwPageShowInput,
  GwPageShowResult,
  GwPageSmartTracklistInput,
  GwPageSmartTracklistResult,
  GwRadioDetails,
  GwTrack,
  GwProfileTabName,
  GwPageSupport,
} from "./types";

export interface DeezerGwOptions {
  /** Credencial de sesión de Deezer. */
  arl: string;
  proxy?: ProxyOptions;
  /** Header `Accept-Language` (por defecto es-ES). También define el `LANG`
   * que se manda en `page.get` / `pageArtist` / `pagePlaylist` / `pageAlbum`. */
  lang?: string;
  showLogs?: boolean;
  /** Timeout (ms) de cada request HTTP. Por defecto 60 s. */
  timeoutMs?: number;
}

export interface GwSession {
  /** 0 cuando el ARL está expirado y Deezer responde como invitado. */
  userId: number;
}

/** Opciones de usuario que incluyen license_token para streaming. */
export interface GwUserOptions {
  /** Token de licencia para streaming (media.deezer.com). */
  license_token?: string;
  /** Timestamp de expiración del license_token (Unix segundos). */
  expiration_timestamp?: number;
  /** País de la licencia (ej. "US"). */
  license_country?: string;
  /** Si el streaming móvil está habilitado. */
  mobile_streaming?: boolean;
  /** Duración de streaming móvil (segundos). */
  mobile_streaming_duration?: number;
  /** Si streaming web está habilitado. */
  web_streaming?: boolean;
  [key: string]: unknown;
}

/** Resultado de `deezer.getUserData` (bootstrap de la sesión). */
export interface GwUserData {
  USER?: {
    USER_ID?: number;
    USER_PICTURE?: string;
    EMAIL?: string;
    FIRSTNAME?: string;
    LASTNAME?: string;
    /** Opciones de cuenta que contienen license_token. */
    OPTIONS?: GwUserOptions;
    [key: string]: unknown;
  };
  /** País de la cuenta (`US`, `ES`, ...). */
  COUNTRY?: string;
  COUNTRY_CATEGORY?: string;
  SESSION_ID?: string;
  USER_TOKEN?: string;
  checkForm?: string;
  [key: string]: unknown;
}

export interface GwCallOptions {
  /** Reintenta una vez renovando la sesión si el token quedó inválido. */
  retryOnAuthError?: boolean;
}

const CID_MAX = 1e9;

/** Intentos totales por request (el proxy de Musify falla de forma intermitente). */
const POST_ATTEMPTS = 3;
const POST_RETRY_DELAYS_MS = [500, 1500];
/** Timeout por request HTTP si el llamante no define uno (`timeoutMs`). */
const DEFAULT_TIMEOUT_MS = 60_000;
/** Estados que el proxy devuelve cuando la conexión con Deezer falla. */
const RETRYABLE_STATUS = new Set([408, 425, 429, 500, 502, 503, 504]);

function nextCid(): number {
  return Math.floor(Math.random() * CID_MAX);
}

function delay(ms: number): Promise<void> {
  return new Promise((resolve) => setTimeout(resolve, ms));
}

/** El proxy a veces responde HTML ("Bad Gateway") en vez del JSON de Deezer. */
function isGatewayBody(data: unknown): boolean {
  if (typeof data !== "string") return false;
  return /bad gateway|service unavailable|<!doctype html|<html/i.test(data);
}

function readErrorCode(error: GwErrorPayload | undefined): string | null {
  if (!error || typeof error !== "object" || Array.isArray(error)) return null;
  const [code] = Object.keys(error);
  return code ?? null;
}

function readErrorMessage(error: GwErrorPayload | undefined): string | null {
  if (!error) return null;
  if (typeof error === "string") return error.trim() || null;
  if (Array.isArray(error)) return error.length ? JSON.stringify(error) : null;

  const [code, message] = Object.entries(error)[0] ?? [];
  if (!code) return null;
  return typeof message === "string" ? message : String(message ?? code);
}

function isAuthError(code: string | null, message: string | null): boolean {
  const haystack = `${code ?? ""} ${message ?? ""}`.toLowerCase();
  return (
    haystack.includes("arl_expired") ||
    haystack.includes("invalid_token") ||
    haystack.includes("not_logged") ||
    haystack.includes("session_expired") ||
    /token.*(expired|invalid)/.test(haystack) ||
    /(expired|invalid).*token/.test(haystack)
  );
}

/**
 * Cliente de la API privada de Deezer (`/ajax/gw-light.php`).
 *
 * La autenticación sigue el flujo de `deezer-arl`:
 * 1. `deezer.getUserData` con la cookie `arl` devuelve el `checkForm` (api_token).
 * 2. El resto de métodos se llaman con `api_token=<checkForm>` + cookies.
 */
export class DeezerGwClient {
  private readonly arl: string;
  private readonly lang: string;
  private readonly log: Logger;
  private readonly http: AxiosInstance;
  private readonly jar = new CookieJar();

  private apiToken = "";
  private userData: GwUserData | null = null;
  private currentSession: GwSession = { userId: 0 };
  private authLock: Promise<void> | null = null;

  constructor(options: DeezerGwOptions) {
    if (!options?.arl?.trim()) {
      throw new GwAuthError(
        "No se proporcionó ARL. Pasa la credencial en `createDeezerGwClient({ arl })`.",
      );
    }

    this.arl = options.arl.trim();
    this.lang = options.lang?.trim() || DEFAULT_LANG;
    this.log = createLogger(options.showLogs ?? false, "deezer-gw");

    this.jar.set("arl", this.arl);

    this.http = axios.create({
      timeout: options.timeoutMs ?? DEFAULT_TIMEOUT_MS,
      validateStatus: () => true,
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

  /** Sesión actual (userId 0 = invitado / ARL expirado). */
  get session(): GwSession {
    return { ...this.currentSession };
  }

  private requestHeaders(): Record<string, string> {
    const headers: Record<string, string> = {
      "Content-Type": "application/json",
      "Accept-Language": this.lang,
      Origin: WEB_ORIGIN,
      Referer: `${WEB_ORIGIN}/`,
    };

    const cookie = this.jar.header();
    if (cookie) headers.Cookie = cookie;

    return headers;
  }

  private buildUrl(method: string, apiToken: string): string {
    return (
      `${AUTH_GATEAWAY_API}?method=${encodeURIComponent(method)}` +
      `&input=${INPUT}&api_version=${API_VERSION}` +
      `&api_token=${encodeURIComponent(apiToken)}&cid=${nextCid()}`
    );
  }

  private async post(
    method: string,
    payload: unknown,
    apiToken: string,
  ): Promise<AxiosResponse<GwEnvelope<unknown>>> {
    let lastError: unknown;

    for (let attempt = 0; attempt < POST_ATTEMPTS; attempt += 1) {
      try {
        const response = await this.http.post<GwEnvelope<unknown>>(
          this.buildUrl(method, apiToken),
          payload,
          {
            headers: this.requestHeaders(),
            maxContentLength: Infinity,
            maxBodyLength: Infinity,
          },
        );
        this.jar.absorb(response.headers["set-cookie"]);

        if (
          !RETRYABLE_STATUS.has(response.status) &&
          !isGatewayBody(response.data)
        ) {
          if (response.status >= 400) {
            throw new GwNetworkError(
              `gw-light (${method}) respondió HTTP ${response.status}`,
            );
          }
          return response;
        }

        lastError = new GwNetworkError(
          `gw-light (${method}) respondió HTTP ${response.status}` +
            (isGatewayBody(response.data) ? " (Bad Gateway del proxy)" : ""),
        );
      } catch (cause) {
        if (cause instanceof GwNetworkError) throw cause;
        lastError = new GwNetworkError(
          `Fallo de red al llamar a gw-light (${method})`,
          { cause },
        );
      }

      if (attempt < POST_ATTEMPTS - 1) {
        const waitMs = POST_RETRY_DELAYS_MS[attempt] ?? 1500;
        this.log.warn(
          `gw-light ${method}: reintento ${attempt + 1}/${POST_ATTEMPTS - 1} en ${waitMs}ms`,
        );
        await delay(waitMs);
      }
    }

    throw lastError instanceof GwError
      ? lastError
      : new GwNetworkError(`Fallo al llamar a gw-light (${method})`, {
          cause: lastError,
        });
  }

  /** Pide la sesión a Deezer una sola vez (single-flight). */
  private async ensureSession(): Promise<void> {
    if (this.apiToken) return;

    if (this.authLock) {
      await this.authLock;
      if (this.apiToken) return;
    }

    this.authLock = this.authenticate().finally(() => {
      this.authLock = null;
    });

    await this.authLock;
  }

  private async authenticate(): Promise<void> {
    const started = Date.now();
    this.log.log("Autenticando sesión gw-light...");

    const response = await this.post("deezer.getUserData", {}, "");
    const body = (response.data ?? {}) as GwEnvelope<GwUserData>;
    const results = (body.results ?? {}) as GwUserData;
    const errorCode = readErrorCode(body.error);
    const errorMessage = readErrorMessage(body.error);
    const hasResults = Object.keys(results).length > 0;

    if (!hasResults && (errorCode || errorMessage)) {
      throw new GwAuthError(
        `Deezer rechazó la sesión: ${errorMessage ?? errorCode}`,
      );
    }

    const token = results.checkForm;
    if (!token) {
      throw new GwAuthError(
        "Deezer no devolvió el token de sesión (checkForm). ¿El ARL es válido?",
      );
    }

    this.apiToken = token;
    this.userData = results;

    const userId = Number(results.USER?.USER_ID ?? 0);
    this.currentSession = { userId };

    const detail =
      userId > 0 ? `userId=${userId}` : "sesión invitado (¿ARL expirado?)";
    this.log.log(`Sesión lista (${detail}) en ${Date.now() - started}ms`);
  }

  private async execute<T>(
    method: string,
    payload: unknown,
    options: GwCallOptions,
  ): Promise<T> {
    await this.ensureSession();

    const response = await this.post(method, payload, this.apiToken);
    const raw = response.data;

    if (!raw || typeof raw !== "object" || Array.isArray(raw)) {
      throw new GwError(
        `gw-light (${method}) devolvió una respuesta inesperada: ` +
          `${String(raw).slice(0, 160)}`,
      );
    }

    const body = raw as GwEnvelope<T>;
    const errorCode = readErrorCode(body.error);
    const errorMessage = readErrorMessage(body.error);

    if (errorCode || errorMessage) {
      // Deezer puede invalidar el api_token antes de tiempo: renovamos y
      // reintentamos una única vez.
      if (
        options.retryOnAuthError !== false &&
        isAuthError(errorCode, errorMessage)
      ) {
        this.log.warn(
          `gw-light ${method}: ${errorMessage ?? errorCode} — renovando sesión`,
        );
        this.apiToken = "";
        this.userData = null;
        return this.execute<T>(method, payload, { retryOnAuthError: false });
      }

      // `arl_expired` con datos parciales: Deezer devuelve la sesión invitado.
      if (
        errorMessage === "arl_expired" &&
        body.results &&
        Object.keys(body.results as object).length > 0
      ) {
        return body.results;
      }

      throw new GwError(
        `Deezer gw-light (${method}): ${errorMessage ?? errorCode}`,
      );
    }

    return (body.results ?? ({} as T)) as T;
  }

  // ---- Type-safe overloads for call() ----

  /** `deezer.getUserData`: datos de la cuenta autenticada. */
  async call<T = unknown>(
    method: "deezer.getUserData",
    payload: {},
    options?: GwCallOptions,
  ): Promise<GwUserData>;

  /** `song.getData`: ficha básica de una canción. */
  async call<T = unknown>(
    method: "song.getData",
    payload: { SNG_ID: string },
    options?: GwCallOptions,
  ): Promise<GwTrack>;

  /** `artist.getData`: ficha básica de un artista. */
  async call<T = unknown>(
    method: "artist.getData",
    payload: { ART_ID: string },
    options?: GwCallOptions,
  ): Promise<GwArtist>;

  /** `album.getData`: ficha básica de un álbum. */
  async call<T = unknown>(
    method: "album.getData",
    payload: { ALB_ID: string },
    options?: GwCallOptions,
  ): Promise<GwAlbum>;

  /** `radio.getData`: metadatos de una radio. */
  async call<T = unknown>(
    method: "radio.getData",
    payload: { RADIO_ID: string },
    options?: GwCallOptions,
  ): Promise<GwRadioDetails>;

  /** `page.get`: página CMS de Deezer (channels, home, etc.). */
  async call<T = unknown>(
    method: "page.get",
    payload: {
      PAGE: string;
      VERSION?: string;
      LANG?: string;
      SUPPORT?: GwPageSupport;
      GENRE_ID?: string | number;
      MOOD_ID?: string | number;
    },
    options?: GwCallOptions,
  ): Promise<GwPageGetResult>;

  /** `deezer.pageArtist`: ficha completa de un artista. */
  async call<T = unknown>(
    method: "deezer.pageArtist",
    payload: {
      ART_ID: string | number;
      LANG?: string;
      NB_ALBUMS?: number;
      NB_TOP?: number;
    },
    options?: GwCallOptions,
  ): Promise<GwPageArtistResult>;

  /** `deezer.pagePlaylist`: playlist completa. */
  async call<T = unknown>(
    method: "deezer.pagePlaylist",
    payload: {
      PLAYLIST_ID: string | number;
      LANG?: string;
      NB?: number;
      START?: number;
    },
    options?: GwCallOptions,
  ): Promise<GwPagePlaylistResult>;

  /** `deezer.pageAlbum`: álbum completo. */
  async call<T = unknown>(
    method: "deezer.pageAlbum",
    payload: {
      ALB_ID: string | number;
      LANG?: string;
    },
    options?: GwCallOptions,
  ): Promise<GwPageAlbumResult>;

  /** `deezer.pageTrack`: ficha completa de una canción. */
  async call<T = unknown>(
    method: "deezer.pageTrack",
    payload: {
      SNG_ID: string | number;
      LANG?: string;
    },
    options?: GwCallOptions,
  ): Promise<GwPageTrackResult>;

  /** `deezer.pageProfile`: perfil de un usuario y pestaña solicitada. */
  async call<T = unknown>(
    method: "deezer.pageProfile",
    payload: {
      USER_ID: string | number;
      LANG?: string;
      TAB?: GwProfileTabName;
    },
    options?: GwCallOptions,
  ): Promise<GwPageProfileResult>;

  /** `deezer.pageShow`: ficha de un podcast y sus episodios. */
  async call<T = unknown>(
    method: "deezer.pageShow",
    payload: {
      SHOW_ID: string | number;
      LANG?: string;
      NB?: number;
      START?: number;
    },
    options?: GwCallOptions,
  ): Promise<GwPageShowResult>;

  /** `deezer.pageRadio`: radio de un género o artista. */
  async call<T = unknown>(
    method: "deezer.pageRadio",
    payload: {
      ID: string | number;
      TYPE: "genre" | "artist";
      LANG?: string;
    },
    options?: GwCallOptions,
  ): Promise<GwPageRadioResult>;

  /** `deezer.pageSmartTracklist`: lista generada por Deezer. */
  async call<T = unknown>(
    method: "deezer.pageSmartTracklist",
    payload: {
      SMARTTRACKLIST_ID: string;
      ID?: string;
      METHOD?: string;
      USER_ID?: string | number;
      LANG?: string;
    },
    options?: GwCallOptions,
  ): Promise<GwPageSmartTracklistResult>;

  /** `deezer.pageSearch`: búsqueda global de Deezer (12 secciones). */
  async call<T = unknown>(
    method: "deezer.pageSearch",
    payload: GwPageSearchInput,
    options?: GwCallOptions,
  ): Promise<GwPageSearchResult>;

  /** Llama a cualquier método de gw-light y devuelve sus `results`. */
  async call<T = unknown>(
    method: string,
    payload?: unknown,
    options?: GwCallOptions,
  ): Promise<T>;

  async call<T = unknown>(
    method: string,
    payload: unknown = {},
    options: GwCallOptions = {},
  ): Promise<T> {
    if (!method?.trim()) {
      throw new GwError("Falta el método de gw-light.");
    }
    return this.execute<T>(method.trim(), payload, options);
  }

  /**
   * `deezer.getUserData`: datos de la cuenta autenticada. Reusa la respuesta
   * del bootstrap para no pedirla dos veces.
   */
  async getUserData(): Promise<GwUserData> {
    if (this.userData) return this.userData;

    const data = await this.call<GwUserData>(
      "deezer.getUserData",
      {},
      { retryOnAuthError: false },
    );
    this.userData = data;

    const userId = Number(data.USER?.USER_ID ?? 0);
    if (userId !== this.currentSession.userId) {
      this.currentSession = { userId };
    }

    return data;
  }

  /**
   * Obtiene el license_token para streaming desde la sesión autenticada.
   * El token viene en `deezer.getUserData` -> USER.OPTIONS (license_token, expiration_timestamp, license_country).
   */
  async getLicenseToken(): Promise<{
    token: string;
    expirationTimestamp: number;
    licenseCountry: string;
  }> {
    const userData = await this.getUserData();

    const options = userData.USER?.OPTIONS;
    const token = options?.license_token;
    const expirationTimestamp = options?.expiration_timestamp;
    const licenseCountry = options?.license_country;

    if (!token) {
      throw new GwError(
        "No license_token en deezer.getUserData.USER.OPTIONS. ¿El ARL tiene permisos de streaming?",
      );
    }

    return {
      token,
      expirationTimestamp: expirationTimestamp ?? 0,
      licenseCountry: licenseCountry ?? "UNKNOWN",
    };
  }

  /** `song.getData`: ficha básica de una canción. */
  async getTrack(sngId: string | number): Promise<GwTrack> {
    return this.call<GwTrack>("song.getData", {
      SNG_ID: this.requireId(sngId, "SNG_ID", "la canción"),
    });
  }

  /** `artist.getData`: ficha básica de un artista. */
  async getArtist(artId: string | number): Promise<GwArtist> {
    return this.call<GwArtist>("artist.getData", {
      ART_ID: this.requireId(artId, "ART_ID", "el artista"),
    });
  }

  /** `album.getData`: ficha básica de un álbum. */
  async getAlbum(albId: string | number): Promise<GwAlbum> {
    return this.call<GwAlbum>("album.getData", {
      ALB_ID: this.requireId(albId, "ALB_ID", "el álbum"),
    });
  }

  /** `radio.getData`: metadatos de una radio. */
  async getRadio(radioId: string | number): Promise<GwRadioDetails> {
    return this.call<GwRadioDetails>("radio.getData", {
      RADIO_ID: this.requireId(radioId, "RADIO_ID", "la radio"),
    });
  }

  /** `page.get`: página CMS de Deezer (channels, home, etc.). */
  async pageGet(input: GwPageGetInput): Promise<GwPageGetResult> {
    if (!input?.PAGE?.trim()) {
      throw new GwError("Falta la página CMS (`PAGE`) para page.get.");
    }

    return this.call<GwPageGetResult>("page.get", {
      ...input,
      VERSION: input.VERSION ?? DEFAULT_PAGE_VERSION,
      LANG: input.LANG ?? this.contentLang(),
      SUPPORT: input.SUPPORT ?? DEFAULT_PAGE_SUPPORT,
    });
  }

  /**
   * `deezer.pageArtist`: ficha completa de un artista (top de canciones,
   * álbumes, playlists relacionadas, biografía, etc.).
   */
  async pageArtist(input: GwPageArtistInput): Promise<GwPageArtistResult> {
    const artId = input?.ART_ID;

    if (artId === undefined || artId === null || !String(artId).trim()) {
      throw new GwError("Falta el artista (`ART_ID`) para deezer.pageArtist.");
    }

    const { LANG, NB_ALBUMS, NB_TOP } = input;

    return this.call<GwPageArtistResult>("deezer.pageArtist", {
      ART_ID: String(artId).trim(),
      LANG: LANG ?? this.contentLang(),
      ...(NB_ALBUMS !== undefined ? { NB_ALBUMS } : {}),
      ...(NB_TOP !== undefined ? { NB_TOP } : {}),
    });
  }

  /**
   * `deezer.pagePlaylist`: playlist completa (metadatos, canciones y
   * comentarios).
   */
  async pagePlaylist(
    input: GwPagePlaylistInput,
  ): Promise<GwPagePlaylistResult> {
    const playlistId = input?.PLAYLIST_ID;

    if (
      playlistId === undefined ||
      playlistId === null ||
      !String(playlistId).trim()
    ) {
      throw new GwError(
        "Falta la playlist (`PLAYLIST_ID`) para deezer.pagePlaylist.",
      );
    }

    return this.call<GwPagePlaylistResult>("deezer.pagePlaylist", {
      PLAYLIST_ID: String(playlistId).trim(),
      LANG: input.LANG ?? this.contentLang(),
      ...(input.NB !== undefined ? { NB: input.NB } : {}),
      ...(input.START !== undefined ? { START: input.START } : {}),
    });
  }

  /**
   * `deezer.pageAlbum`: álbum completo (canciones, otros álbumes del artista y
   * artistas relacionados).
   */
  async pageAlbum(input: GwPageAlbumInput): Promise<GwPageAlbumResult> {
    const albId = input?.ALB_ID;

    if (albId === undefined || albId === null || !String(albId).trim()) {
      throw new GwError("Falta el álbum (`ALB_ID`) para deezer.pageAlbum.");
    }

    return this.call<GwPageAlbumResult>("deezer.pageAlbum", {
      ALB_ID: String(albId).trim(),
      LANG: input.LANG ?? this.contentLang(),
    });
  }

  /**
   * `deezer.pageTrack`: ficha completa de una canción (incluye otras versiones
   * con el mismo ISRC y álbumes relacionados).
   */
  async pageTrack(input: GwPageTrackInput): Promise<GwPageTrackResult> {
    return this.call<GwPageTrackResult>("deezer.pageTrack", {
      SNG_ID: this.requireId(input?.SNG_ID, "SNG_ID", "la canción"),
      LANG: input.LANG ?? this.contentLang(),
    });
  }

  /**
   * `deezer.pageProfile`: perfil de un usuario y la pestaña solicitada
   * (`home`, `playlists`, `albums`, `artists`, `loved`, `history`,
   * `followers`, `podcasts`).
   */
  async pageProfile(input: GwPageProfileInput): Promise<GwPageProfileResult> {
    return this.call<GwPageProfileResult>("deezer.pageProfile", {
      USER_ID: this.requireId(input?.USER_ID, "USER_ID", "el usuario"),
      LANG: input.LANG ?? this.contentLang(),
      ...(input.TAB ? { TAB: input.TAB } : {}),
    });
  }

  /** `deezer.pageShow`: ficha de un podcast y sus episodios. */
  async pageShow(input: GwPageShowInput): Promise<GwPageShowResult> {
    return this.call<GwPageShowResult>("deezer.pageShow", {
      SHOW_ID: this.requireId(input?.SHOW_ID, "SHOW_ID", "el podcast"),
      LANG: input.LANG ?? this.contentLang(),
      ...(input.NB !== undefined ? { NB: input.NB } : {}),
      ...(input.START !== undefined ? { START: input.START } : {}),
    });
  }

  /**
   * `deezer.pageRadio`: radio de un género (`TYPE: "genre"`, ID = GENRE_ID) o
   * de un artista (`TYPE: "artist"`, ID = ART_ID).
   */
  async pageRadio(input: GwPageRadioInput): Promise<GwPageRadioResult> {
    return this.call<GwPageRadioResult>("deezer.pageRadio", {
      ID: this.requireId(input?.ID, "ID", "el ID de la radio"),
      TYPE: input.TYPE,
      LANG: input.LANG ?? this.contentLang(),
    });
  }

  /**
   * `deezer.pageSmartTracklist`: lista generada por Deezer (p. ej.
   * `new-releases` o `inspired-by-1`, que salen en `page.get` de home).
   */
  async pageSmartTracklist(
    input: GwPageSmartTracklistInput,
  ): Promise<GwPageSmartTracklistResult> {
    return this.call<GwPageSmartTracklistResult>("deezer.pageSmartTracklist", {
      SMARTTRACKLIST_ID: this.requireId(
        input?.SMARTTRACKLIST_ID,
        "SMARTTRACKLIST_ID",
        "el smarttracklist",
      ),
      LANG: input.LANG ?? this.contentLang(),
      ...(input.ID ? { ID: input.ID } : {}),
      ...(input.METHOD ? { METHOD: input.METHOD } : {}),
      ...(input.USER_ID !== undefined ? { USER_ID: input.USER_ID } : {}),
    });
  }

  /**
   * `deezer.pageSearch`: búsqueda global de Deezer. Ojo: el parámetro `TYPE`
   * no filtra en el servidor; las 12 secciones se devuelven siempre.
   */
  async pageSearch(input: GwPageSearchInput): Promise<GwPageSearchResult> {
    if (!input?.QUERY?.trim()) {
      throw new GwError("Falta la consulta de búsqueda (`QUERY`).");
    }
    return this.call<GwPageSearchResult>("deezer.pageSearch", {
      QUERY: input.QUERY,
      LANG: input.LANG ?? this.contentLang(),
      ...(input.TYPE ? { TYPE: input.TYPE } : {}),
      ...(input.NB !== undefined ? { NB: input.NB } : {}),
      ...(input.START !== undefined ? { START: input.START } : {}),
    });
  }

  /** Valida y normaliza un ID de gw-light (`SNG_ID`, `ALB_ID`, ...). */
  private requireId(
    value: string | number | undefined | null,
    key: string,
    label: string,
  ): string {
    if (value === undefined || value === null || !String(value).trim()) {
      throw new GwError(`Falta ${label} (\`${key}\`).`);
    }
    return String(value).trim();
  }

  /** Idioma principal del header `Accept-Language` (`es-ES,...` → `es`). */
  private contentLang(): string {
    const primary = this.lang.split(/[,;]/)[0]?.trim().split("-")[0];
    return primary?.toLowerCase() || "en";
  }
}

export function createDeezerGwClient(options: DeezerGwOptions): DeezerGwClient {
  return new DeezerGwClient(options);
}
