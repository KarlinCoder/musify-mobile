/**
 * ISRC → metadata resolution and LyricFind row matching.
 *
 * The library path uses `fetch` only (no Node builtins) so it runs on
 * React Native. The default resolver resolves an ISRC through the Deezer
 * public API; callers can inject their own resolver or pass metadata
 * directly to `findByIsrc`.
 */

import {
  DEFAULT_LANG,
  USER_AGENT,
  wrapWithProxy,
  type ProxyOptions,
} from "shared";
import type {
  FetchLike,
  IsrcResolver,
  LyricFindMatch,
  LyricFindTrack,
  TrackMetadata,
} from "./types";
import { buildSearchQuery, similarity } from "./format";
import { ConfigError } from "./errors";

// ---------------------------------------------------------------------------
// Deezer → TrackMetadata (default resolver)
// ---------------------------------------------------------------------------

interface DeezerTrackRaw {
  id?: number;
  title?: string;
  title_short?: string;
  isrc?: string;
  duration?: number;
  release_date?: string;
  explicit_lyrics?: boolean;
  explicit_content_lyrics?: number;
  album?: {
    id?: number;
    title?: string;
    release_date?: string;
  };
  artist?: { name?: string };
  contributors?: Array<{ name?: string }>;
  error?: { type?: string; message?: string; code?: number };
}

function mapDeezerTrack(raw: DeezerTrackRaw): TrackMetadata {
  const contributors = (raw.contributors ?? [])
    .map((c) => c.name?.trim())
    .filter((n): n is string => Boolean(n));

  return {
    id: raw.id != null ? String(raw.id) : null,
    title: raw.title?.trim() ?? raw.title_short?.trim() ?? "",
    duration: raw.duration ?? null,
    releaseDate: raw.release_date ?? null,
    explicit: Boolean(
      raw.explicit_lyrics ?? raw.explicit_content_lyrics,
    ),
    contributors,
    artist: { name: raw.artist?.name?.trim() || null },
    album: {
      id: raw.album?.id != null ? String(raw.album.id) : null,
      title: raw.album?.title?.trim() || null,
      releaseDate: raw.album?.release_date ?? null,
    },
    isrc: raw.isrc?.trim() || null,
  };
}

export interface ResolverConfig {
  proxy?: ProxyOptions;
  fetch?: FetchLike;
  timeoutMs?: number;
  lang?: string;
}

/**
 * Builds a default ISRC resolver that hits
 * `https://api.deezer.com/track/isrc:<ISRC>` over `fetch`.
 *
 * The path contains no `search`, so it needs no proxy rewrite; we just wrap
 * the full URL when `proxy.wrapRequests` is set.
 */
export function defaultIsrcResolver(config: ResolverConfig = {}): IsrcResolver {
  const doFetch: FetchLike = config.fetch ?? globalThis.fetch;

  return async (isrc: string): Promise<TrackMetadata | null> => {
    let url = `https://api.deezer.com/track/isrc:${encodeURIComponent(isrc)}`;
    if (config.proxy?.wrapRequests) {
      url = wrapWithProxy(url, config.proxy.extraProxy);
    }

    const headers: Record<string, string> = {
      Accept: "application/json",
      "Accept-Language": config.lang ?? DEFAULT_LANG,
      "User-Agent": USER_AGENT,
    };

    const response = await doFetch(url, { headers });
    if (!response.ok) {
      // Deezer's public API is 200-only; a non-200 means the resolver host
      // (or the proxy) is unreachable. Surface it as a config/usage concern.
      throw new ConfigError(
        `ISRC resolver (Deezer) respondió HTTP ${response.status}`,
        `no se pudo resolver ${isrc}`,
      );
    }

    const data = (await response.json()) as DeezerTrackRaw;
    if (data && typeof data === "object" && data.error) {
      // Deezer reports business errors (e.g. no track for this ISRC) as a 200
      // with an `error` body — treat "no data" as a clean null, not a throw.
      return null;
    }

    return mapDeezerTrack(data);
  };
}

// ---------------------------------------------------------------------------
// LyricFind row matching
// ---------------------------------------------------------------------------

/**
 * Computes how a single LyricFind row relates to the queried ISRC + metadata.
 * An exact ISRC hit is the strongest signal; otherwise we fall back to a
 * fuzzy artist+title score.
 */
export function computeMatch(
  row: Pick<LyricFindTrack, "isrcs" | "title" | "artist">,
  isrc: string,
  metadata: TrackMetadata,
): LyricFindMatch {
  const isrcs = (row.isrcs ?? []).map((v) => v.toUpperCase());

  if (isrcs.includes(isrc)) {
    return { isrc, kind: "isrc", score: 1 };
  }

  const titleSim = similarity(row.title ?? "", metadata.title);
  const artistSim = similarity(row.artist ?? "", metadata.artist.name ?? "");
  const combined = 0.6 * titleSim + 0.4 * artistSim;
  const score = Math.max(0.35, combined) * (row.isrcs.length ? 0.99 : 0.9);

  return { isrc: null, kind: "fuzzy", score: Math.round(score * 1000) / 1000 };
}

/**
 * Stamps every row with its `match`, then sorts best-first:
 * exact-ISRC > fuzzy score > viewable > hasLrc. Returns a new array.
 */
export function rankTracks(
  rows: LyricFindTrack[],
  isrc: string,
  metadata: TrackMetadata,
): LyricFindTrack[] {
  const stamped = rows.map((row) => ({
    ...row,
    match: computeMatch(row, isrc, metadata),
  }));

  stamped.sort((a, b) => {
    if (a.match.kind !== b.match.kind) {
      return a.match.kind === "isrc" ? -1 : b.match.kind === "isrc" ? 1 : 0;
    }
    if (a.match.score !== b.match.score) {
      return b.match.score - a.match.score;
    }
    if (a.viewable !== b.viewable) return a.viewable ? -1 : 1;
    if (a.hasLrc !== b.hasLrc) return a.hasLrc ? -1 : 1;
    return (b.duration ?? 0) - (a.duration ?? 0);
  });

  return stamped;
}
