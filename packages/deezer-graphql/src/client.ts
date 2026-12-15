import axios, { type AxiosInstance } from "axios";
import { GraphQLClient } from "graphql-request";
import { AUTH_URL, API_URL } from "./constants";
import { DeezerGraphQLOptions } from "./types";

/**
 * Margen de refresco del JWT: se renueva antes de que caduque para no operar
 * en la frontera exacta del TTL (Deezer emite JWTs con ~360 s de vida).
 */
const REFRESH_MARGIN_SECONDS = 30;

/**
 * Decodifica el payload base64url de un JWT (alfabeto correcto `-_`, sin Buffer,
 * compatible con React Native). Devuelve las claims o `null` si no se pueden leer.
 */
function decodeJwtClaims(jwt: string): { exp?: number; iat?: number } | null {
  try {
    const payload = jwt.split(".")[1];
    if (!payload) return null;

    const alphabet =
      "ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz0123456789-_";
    let buffer = 0;
    let bits = 0;
    let json = "";
    for (const char of payload.replace(/=+$/, "")) {
      const value = alphabet.indexOf(char);
      if (value === -1) continue;
      buffer = (buffer << 6) | value;
      bits += 6;
      if (bits >= 8) {
        bits -= 8;
        json += String.fromCharCode((buffer >> bits) & 0xff);
      }
    }
    return JSON.parse(json);
  } catch {
    return null;
  }
}

export class DeezerGraphQLAuth {
  private jwt = "";
  /** `exp` y `iat` del JWT en ms (null si el token no trae esas claims). */
  private jwtExpiresAt: number | null = null;
  private jwtIssuedAt: number | null = null;
  /** `Date.now()` en el momento en que se obtuvo el JWT. */
  private jwtFetchedAtLocal = 0;
  private http: AxiosInstance;
  private gqlClient: GraphQLClient;
  private _lastResponseStatus: number | null = null;
  private authLock: Promise<void> | null = null;

  constructor(
    private readonly arl: string,
    private readonly options: DeezerGraphQLOptions = {},
  ) {
    this.http = axios.create({ validateStatus: () => true });

    if (options.proxy?.wrapRequests) {
      this.http.interceptors.request.use((config) => {
        if (config.url && /^https?:\/\//.test(config.url)) {
          config.url = `https://musify-proxy.api.karlincoder.com/?url=${encodeURIComponent(config.url)}`;
        }
        return config;
      });
    }

    this.gqlClient = new GraphQLClient(API_URL, {
      requestMiddleware: async (request) => {
        const headers = new Headers(request.headers);
        headers.set("Authorization", `Bearer ${await this.getJwt()}`);
        return { ...request, headers };
      },
    });
  }

  get lastResponseStatus() {
    return this._lastResponseStatus;
  }

  /**
   * Segundos restantes del JWT cacheado: 0 si no hay JWT, -1 si el token no
   * trae claim de `exp` (TTL desconocido). Útil para debug y tests.
   */
  get jwtTtlSeconds(): number {
    if (!this.jwt) return 0;
    if (this.jwtExpiresAt == null) return -1;
    return Math.max(0, Math.floor((this.jwtExpiresAt - Date.now()) / 1000));
  }

  /**
   * ¿El JWT cacheado sigue usable?
   * - Sin token: false.
   * - Sin claim `exp`: se fía de la caché (comportamiento anterior).
   * - Con `exp`: válido hasta `exp - REFRESH_MARGIN_SECONDS`.
   * - Tolerancia a reloj desfasado: si `exp` ya está en el pasado local justo
   *   después de obtenerlo (el reloj local va adelantado al de Deezer), se
   *   confía en el TTL local medido (`exp - iat`) desde el fetch, con el mismo margen.
   */
  private hasValidJwt(): boolean {
    if (!this.jwt) return false;
    const now = Date.now();
    if (this.jwtExpiresAt == null) return true;
    if (now < this.jwtExpiresAt - REFRESH_MARGIN_SECONDS * 1000) return true;
    if (
      this.jwtIssuedAt != null &&
      this.jwtExpiresAt > this.jwtIssuedAt &&
      now <
        this.jwtFetchedAtLocal +
          (this.jwtExpiresAt - this.jwtIssuedAt - REFRESH_MARGIN_SECONDS * 1000)
    ) {
      return true;
    }
    return false;
  }

  /** Descarta el JWT cacheado y su metadata de TTL (reintento 401/403 o error de auth). */
  invalidateJwt() {
    this.jwt = "";
    this.jwtExpiresAt = null;
    this.jwtIssuedAt = null;
    this.jwtFetchedAtLocal = 0;
  }

  private async getJwt(): Promise<string> {
    if (this.hasValidJwt()) return this.jwt;
    if (this.authLock) {
      await this.authLock;
      if (this.hasValidJwt()) return this.jwt;
    }

    this.authLock = (async () => {
      try {
        const { data, status } = await this.http.post(AUTH_URL, null, {
          headers: { Cookie: `arl=${this.arl}`, "Content-Type": "application/json" },
          validateStatus: () => true,
        });
        const newJwt: string | undefined = data?.jwt;
        if (!newJwt) {
          // Auth falló (401 del auth endpoint, red, etc.): descartar cualquier
          // token restante para que el siguiente uso reintente de cero.
          this.invalidateJwt();
          throw new Error(`No JWT - status: ${status}, data: ${JSON.stringify(data)}`);
        }
        const claims = decodeJwtClaims(newJwt);
        this.jwt = newJwt;
        this.jwtExpiresAt =
          typeof claims?.exp === "number" ? claims.exp * 1000 : null;
        this.jwtIssuedAt =
          typeof claims?.iat === "number" ? claims.iat * 1000 : null;
        this.jwtFetchedAtLocal = Date.now();
      } finally {
        this.authLock = null;
      }
    })();
    await this.authLock;
    if (!this.jwt) throw new Error("No hay JWT disponible");
    return this.jwt;
  }

  async run(query: string, variables: Record<string, unknown> = {}, isRetry = false): Promise<unknown> {
    try {
      const result = await this.gqlClient.request(query, variables);
      this._lastResponseStatus = 200;
      return result;
    } catch (error: any) {
      // Si hay respuesta con datos (errores parciales de GraphQL como letras no disponibles),
      // devolver los datos en lugar de lanzar error
      if (error.response?.data) {
        this._lastResponseStatus = 200;
        return error.response.data;
      }

      if ((error.response?.status === 401 || error.response?.status === 403) && !isRetry) {
        this.invalidateJwt();
        return this.run(query, variables, true);
      }
      this._lastResponseStatus = error.response?.status ?? 500;
      throw error;
    }
  }
}

export function createDeezerGraphQLAuth(arl: string, options: DeezerGraphQLOptions = {}) {
  return new DeezerGraphQLAuth(arl, options);
}
