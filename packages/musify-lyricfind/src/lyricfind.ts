/**
 * LyricFind client (React Native compatible — fetch-only).
 *
 * Option 3: no credentials required to *search* by ISRC and to read
 * metadata / snippet / availability flags / public URL. The full-lyrics
 * method, `getLyrics`, throws `AuthRequiredError` until the caller plugs
 * in a cookie `token` or the official `apiKey` + `displayKey`.
 *
 * The public search endpoint cannot filter by ISRC, so ISRC lookups first
 * resolve to title/artist (Deezer public API by default, or caller-supplied
 * metadata / resolver), then search `artist + title` and match the rows'
 * `isrcs[]` back to the queried ISRC.
 */

import {
  DEFAULT_LANG,
  USER_AGENT,
  createLogger,
  wrapWithProxy,
  type Logger,
} from "shared";
import {
  AuthRequiredError,
  NetworkError,
  NoMatchError,
  UsageError,
} from "./errors";
import { buildSearchQuery, parseDurationSeconds, parseIsrc } from "./format";
import { defaultIsrcResolver, rankTracks } from "./matching";
import type {
  FetchLike,
  IsrcResolver,
  LyricFindClientOptions,
  LyricFindResult,
  LyricFindTrack,
  TrackMetadata,
} from "./types";

const LYRICFIND_API = "https://lyrics.lyricfind.com";
const LYRICFIND_OFFICIAL = "https://api.lyricfind.com";
const SEARCH_ATTEMPTS = 3;
const RETRY_DELAYS_MS = [500, 1500];
const RETRYABLE_STATUS = new Set([408, 425, 429, 500, 502, 503, 504]);

function delay(ms: number): Promise<void> {
  return new Promise((resolve) => setTimeout(resolve, ms));
}

// ---------------------------------------------------------------------------
// Raw response shapes
// ---------------------------------------------------------------------------

interface RawArtist {
  name?: string | null;
  slug?: string | null;
  is_primary?: boolean;
}

interface RawLyricFindTrack {
  lfid?: string;
  isrcs?: string[];
  title?: string | null;
  titleSimple?: string | null;
  artist?: RawArtist | string | null;
  artists?: RawArtist[];
  album?: string | null;
  albumname?: string | null;
  slug?: string | null;
  duration?: string | number | null;
  language?: string | null;
  instrumental?: boolean;
  snippet?: string | null;
  lyricpreview?: string | null;
  preview?: string | null;
  viewable?: boolean;
  has_lrc?: boolean;
  hasLrc?: boolean;
  glp?: string | null;
  lyricfind_url?: string | null;
  url?: string | null;
  rovi?: string | null;
  gracenote?: string | null;
  apple?: number | string | null;
  deezer?: number | string | null;
  spotify?: string | null;
}

function asStr(v: unknown): string | null {
  if (typeof v === "string" && v.trim()) return v.trim();
  if (typeof v === "number" && Number.isFinite(v)) return String(v);
  return null;
}

function asBool(v: unknown): boolean {
  if (typeof v === "boolean") return v;
  if (typeof v === "number") return v === 1;
  if (typeof v === "string") return v === "true" || v === "1";
  return false;
}

/** LyricFind's `artist` is an object; fall back to the primary entry in `artists[]`. */
function artistNameOf(raw: RawLyricFindTrack): string | null {
  if (raw.artist && typeof raw.artist === "object") {
    return asStr(raw.artist.name);
  }
  if (typeof raw.artist === "string") {
    return asStr(raw.artist);
  }
  const primary = raw.artists?.find((a) => a.is_primary) ?? raw.artists?.[0];
  return asStr(primary?.name);
}

function artistSlugOf(raw: RawLyricFindTrack): string | null {
  const primary = raw.artists?.find((a) => a.is_primary) ?? raw.artists?.[0];
  return asStr(primary?.slug);
}

function normalizeTrack(raw: RawLyricFindTrack): LyricFindTrack {
  const slug = asStr(raw.slug);
  const url =
    asStr(raw.lyricfind_url) ??
    asStr(raw.url) ??
    (slug ? `${LYRICFIND_API}/lyrics/${slug}` : null);

  return {
    lfid: asStr(raw.lfid) ?? "",
    isrcs: (raw.isrcs ?? []).map((v) => String(v).toUpperCase()),
    title: asStr(raw.title) ?? asStr(raw.titleSimple),
    artist: artistNameOf(raw),
    artistSlug: artistSlugOf(raw),
    album: asStr(raw.album) ?? asStr(raw.albumname),
    slug,
    duration: parseDurationSeconds(raw.duration),
    language: asStr(raw.language),
    instrumental: asBool(raw.instrumental),
    snippet: asStr(raw.snippet) ?? asStr(raw.lyricpreview) ?? asStr(raw.preview),
    viewable: asBool(raw.viewable),
    hasLrc: asBool(raw.has_lrc ?? raw.hasLrc),
    glp: asStr(raw.glp),
    providerIds: {
      rovi: asStr(raw.rovi),
      gracenote: asStr(raw.gracenote),
      apple: raw.apple != null ? String(raw.apple) : null,
      deezer: raw.deezer != null ? String(raw.deezer) : null,
      spotify: asStr(raw.spotify),
    },
    url,
    match: { isrc: null, kind: "none", score: 0 },
  };
}

/** LyricFind may return the rows at top level or under a few wrappers. */
function extractTracks(body: unknown): RawLyricFindTrack[] {
  if (Array.isArray(body)) return body as RawLyricFindTrack[];
  if (body && typeof body === "object") {
    const obj = body as Record<string, unknown>;
    for (const key of ["tracks", "result", "data", "lyrics"]) {
      if (Array.isArray(obj[key])) return obj[key] as RawLyricFindTrack[];
    }
  }
  return [];
}

// ---------------------------------------------------------------------------
// Client
// ---------------------------------------------------------------------------

export class LyricFindClient {
  private readonly opts: LyricFindClientOptions;
  private readonly doFetch: FetchLike;
  private readonly log: Logger;
  private readonly resolver: IsrcResolver;

  constructor(options: LyricFindClientOptions = {}) {
    this.opts = options;
    this.doFetch = options.fetch ?? globalThis.fetch;
    this.log = createLogger(options.showLogs ?? false, "lyricfind");
    this.resolver =
      options.isrcResolver ??
      defaultIsrcResolver({
        proxy: options.proxy,
        fetch: options.fetch,
        timeoutMs: options.timeoutMs,
        lang: options.lang,
      });
  }

  /** Resolves an ISRC to metadata (default: Deezer public API via fetch). */
  async resolveIsrc(isrc: string): Promise<TrackMetadata | null> {
    const normalized = parseIsrc(isrc);
    if (!normalized) {
      throw new UsageError(
        `ISRC inválido: ${isrc}`,
        "formato esperado: 2 letras + 3 alfanuméricos + 7 dígitos",
      );
    }
    return this.resolver(normalized);
  }

  /** Free-text LyricFind search (no ISRC needed). Returns normalized rows. */
  async search(
    query: string | TrackMetadata,
    options: { territory?: string; limit?: number } = {},
  ): Promise<LyricFindTrack[]> {
    const q = buildSearchQuery(query).trim();
    if (!q) throw new UsageError("La query de búsqueda está vacía");

    const rows = await this.requestSearch(q, options.territory);
    // Without an ISRC anchor every row is an "unmatched" candidate; still
    // order them by viewability / LRC so the most useful come first.
    const ranked = rows.map((row) => ({
      ...row,
      match: { ...row.match, kind: "none" as const, score: 0 },
    }));
    ranked.sort((a, b) => {
      if (a.viewable !== b.viewable) return a.viewable ? -1 : 1;
      if (a.hasLrc !== b.hasLrc) return a.hasLrc ? -1 : 1;
      return (b.duration ?? 0) - (a.duration ?? 0);
    });
    return options.limit ? ranked.slice(0, options.limit) : ranked;
  }

  /**
   * Primary lookup: resolve ISRC → metadata, search LyricFind, and return
   * the ranked matches with metadata + public URL + availability flags.
   * No credentials required.
   */
  async findByIsrc(
    isrc: string,
    overrides: { metadata?: TrackMetadata } = {},
  ): Promise<LyricFindResult> {
    const normalized = parseIsrc(isrc);
    if (!normalized) {
      throw new UsageError(
        `ISRC inválido: ${isrc}`,
        "formato esperado: 2 letras + 3 alfanuméricos + 7 dígitos",
      );
    }

    const metadata =
      overrides.metadata ??
      (await this.resolveIsrc(normalized));
    if (!metadata || !metadata.title) {
      throw new NoMatchError(
        `No se pudo resolver el ISRC ${normalized} a metadatos.`,
        "pasa overrides.metadata o configura un isrcResolver en el client",
      );
    }

    const rows = await this.requestSearch(buildSearchQuery(metadata));
    const ranked = rankTracks(rows, normalized, metadata);
    const best = ranked[0] ?? null;

    return {
      isrc: normalized,
      metadata,
      tracks: ranked,
      best,
      url: best?.url ?? null,
      matchedByIsrc: best?.match.kind === "isrc",
    };
  }

  /** Convenience wrapper returning only the ranked LyricFind rows. */
  async searchByIsrc(
    isrc: string,
    overrides: { metadata?: TrackMetadata } = {},
  ): Promise<LyricFindTrack[]> {
    const result = await this.findByIsrc(isrc, overrides);
    return result.tracks;
  }

  /**
   * Fetch the full lyrics. Option 3 ships without credentials, so this throws
   * `AuthRequiredError` unless a cookie `token` or the official
   * `apiKey` + `displayKey` are supplied (via options or the client config).
   */
  async getLyrics(
    target: LyricFindTrack | { lfid: string },
    options: {
      token?: string;
      apiKey?: string;
      displayKey?: string;
    } = {},
  ): Promise<string> {
    const lfid = target.lfid;
    if (!lfid) {
      throw new UsageError("El target no tiene `lfid` para obtener la letra");
    }

    const token = options.token ?? this.opts.token;
    const apiKey = options.apiKey ?? this.opts.apiKey;
    const displayKey = options.displayKey ?? this.opts.displayKey;

    if (token) return this.getLyricsViaCookie(lfid, token);
    if (apiKey && displayKey) {
      return this.getLyricsViaOfficial(lfid, apiKey, displayKey);
    }

    throw new AuthRequiredError(
      "getLyrics() requiere credenciales de LyricFind (la opción 3 no las incluye).",
      ["token (cookie)", "apiKey + displayKey"],
      "Pasa options.token o options.apiKey + options.displayKey, o configura el client con esos campos.",
    );
  }

  // -----------------------------------------------------------------------
  // Internals
  // -----------------------------------------------------------------------

  private makeSignal(timeoutMs?: number): AbortSignal | undefined {
    const ms = timeoutMs ?? this.opts.timeoutMs;
    if (!ms || ms <= 0) return undefined;
    const controller = new AbortController();
    setTimeout(() => controller.abort(), ms);
    return controller.signal;
  }

  private async buildSearchUrl(query: string, territory?: string): Promise<string> {
    const params = new URLSearchParams();
    params.set("reqtype", "default");
    params.set("territory", territory ?? this.opts.territory ?? "US");
    params.set("searchtype", "track");
    params.set("all", query);
    params.set("output", "json");
    params.set("useragent", this.opts.useragent ?? USER_AGENT);

    let url = `${LYRICFIND_API}/api/v1/search?${params.toString()}`;

    if (this.opts.proxy?.wrapRequests) {
      // The Musify proxy rejects any target whose path contains "search"
      // (PROXY_UNREACHABLE). Rewrite the path so the encoded URL passes the
      // substring check; LyricFind decodes `%73` → `s` and routes normally.
      url = url.replace("/api/v1/search", "/api/v1/%73earch");
      url = wrapWithProxy(url, this.opts.proxy.extraProxy);
    }
    return url;
  }

  private async requestSearch(
    query: string,
    territory?: string,
  ): Promise<LyricFindTrack[]> {
    const url = await this.buildSearchUrl(query, territory);
    let lastError: unknown = new NetworkError(
      "NETWORK",
      "No se intentó la búsqueda de LyricFind",
    );

    for (let attempt = 0; attempt < SEARCH_ATTEMPTS; attempt++) {
      try {
        const response = await this.doFetch(url, {
          headers: {
            Accept: "application/json",
            "Accept-Language": this.opts.lang ?? DEFAULT_LANG,
            "User-Agent": this.opts.useragent ?? USER_AGENT,
          },
          signal: this.makeSignal(),
        });

        if (!response.ok && RETRYABLE_STATUS.has(response.status)) {
          lastError = new NetworkError(
            `HTTP_${response.status}`,
            `LyricFind /search respondió HTTP ${response.status}`,
          );
          this.log.warn(
            `Reintentando /search (intento ${attempt + 1}/${SEARCH_ATTEMPTS})`,
          );
          await delay(RETRY_DELAYS_MS[attempt] ?? 0);
          continue;
        }

        const body: unknown = await response
          .json()
          .catch(() => null);

        if (!response.ok) {
          throw new NetworkError(
            `HTTP_${response.status}`,
            `LyricFind /search respondió HTTP ${response.status}`,
            typeof body === "string" ? body.slice(0, 200) : null,
          );
        }

        return extractTracks(body).map(normalizeTrack);
      } catch (error) {
        if (error instanceof AuthRequiredError) throw error;
        lastError = error;
        const isAbort = error instanceof DOMException && error.name === "AbortError";
        if (!isAbort) {
          await delay(RETRY_DELAYS_MS[attempt] ?? 0);
        }
      }
    }

    throw lastError instanceof Error
      ? lastError
      : new NetworkError("NETWORK", "Fallo desconocido al buscar en LyricFind");
  }

  private async getLyricsViaCookie(
    lfid: string,
    token: string,
  ): Promise<string> {
    const url = `${LYRICFIND_API}/api/v1/lyric?trackid=${encodeURIComponent(lfid)}`;
    const response = await this.doFetch(url, {
      headers: {
        Authorization: `Bearer ${token}`,
        Accept: "application/json",
        "User-Agent": this.opts.useragent ?? USER_AGENT,
      },
      signal: this.makeSignal(),
    });

    if (response.status === 401 || response.status === 403) {
      throw new AuthRequiredError(
        `La cookie token fue rechazada (HTTP ${response.status}).`,
        ["token (cookie) válida"],
        "Renueva el token de LyricFind y reintenta.",
      );
    }

    const body = (await response.json().catch(() => null)) as {
      lyrics?: string;
      text?: string;
    } | null;
    return String(body?.lyrics ?? body?.text ?? "").trim();
  }

  private async getLyricsViaOfficial(
    lfid: string,
    apiKey: string,
    displayKey: string,
  ): Promise<string> {
    const params = new URLSearchParams({
      trackid: `lfid:${lfid}`,
      apikey: apiKey,
      displaykey: displayKey,
    });
    const url = `${LYRICFIND_OFFICIAL}/lyric.do?${params.toString()}`;
    const response = await this.doFetch(url, {
      headers: {
        Accept: "application/json",
        "User-Agent": this.opts.useragent ?? USER_AGENT,
      },
      signal: this.makeSignal(),
    });

    const body = (await response.json().catch(() => null)) as {
      response?: {
        code?: number;
        description?: string;
        lyrics?: { lyrics?: string };
      };
    } | null;

    const inner = body?.response;
    if (!inner || inner.code !== 200 || inner.description === "NOT AUTHORIZED") {
      throw new AuthRequiredError(
        "La key de LyricFind no está autorizada para esta letra.",
        ["apiKey + displayKey válidos"],
        inner?.description ?? null,
      );
    }

    return String(inner.lyrics?.lyrics ?? "").trim();
  }
}

/** Factory mirroring the repo's `create*Client` convention. */
export function createLyricFindClient(
  options: LyricFindClientOptions = {},
): LyricFindClient {
  return new LyricFindClient(options);
}
