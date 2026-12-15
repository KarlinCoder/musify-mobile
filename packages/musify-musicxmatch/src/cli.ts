#!/usr/bin/env node
/**
 * CLI entry point for musify-musicxmatch
 *
 * Usage:
 *   pnpm --dir packages/musify-musicxmatch dev <deezer-track-id|deezer-url|isrc> [options]
 *
 * Without an API key: fetches track metadata from the Deezer public API
 * (or resolves directly by ISRC) and then gets the lyrics from Musixmatch's
 * signed web API.
 */

import { writeFileSync } from "node:fs";
import {
  MusicxmatchClient,
  parseTrackId,
  parseIsrc,
  renderPlain,
  renderLrc,
} from "./index";
import { MusicxmatchError, ConfigError, UsageError } from "./errors";
import type { TrackMetadata, ExitCode, LyricsResult } from "./types";

interface DeezerTrackResponse {
  id: number;
  title: string;
  duration: number;
  explicit: boolean;
  isrc?: string;
  album?: { title: string; release_date: string };
  artist?: { name: string };
  contributors?: Array<{ name: string }>;
}

const DEEZER_API = "https://api.deezer.com";

async function fetchDeezerTrack(trackId: string): Promise<TrackMetadata> {
  const url = `${DEEZER_API}/track/${trackId}`;
  const response = await fetch(url, {
    headers: { Accept: "application/json" },
  });

  if (!response.ok) {
    throw new ConfigError(
      `Deezer respondió HTTP ${response.status} para el track ${trackId}.`,
    );
  }

  const data = (await response.json()) as DeezerTrackResponse;

  if (!data || !data.title || !data.artist?.name) {
    throw new ConfigError(
      `Respuesta de Deezer incompleta para el track ${trackId}.`,
    );
  }

  return {
    id: String(data.id),
    title: data.title,
    duration: data.duration ?? null,
    releaseDate: data.album?.release_date ?? null,
    explicit: Boolean(data.explicit),
    contributors: data.contributors?.map((c) => c.name) ?? [data.artist.name],
    artist: { name: data.artist.name },
    album: {
      id: null,
      title: data.album?.title ?? null,
      releaseDate: data.album?.release_date ?? null,
    },
    isrc: data.isrc ?? null,
  };
}

/** Rebuilds track metadata from a resolved lyrics result (ISRC flow). */
function metadataFromResult(result: LyricsResult, isrc: string): TrackMetadata {
  const artistName = result.match?.artistName ?? null;
  return {
    id: String(result.providerId ?? isrc),
    title: result.match?.trackName ?? isrc,
    duration: result.match?.duration ?? null,
    releaseDate: null,
    explicit: false,
    contributors: artistName ? [artistName] : [],
    artist: { name: artistName },
    album: {
      id: null,
      title: result.match?.albumName ?? null,
      releaseDate: null,
    },
    isrc,
  };
}

async function main(): Promise<void> {
  const args = process.argv.slice(2);

  let input: string | null = null;
  let lrc = false;
  let json = false;
  let proxy = false;
  let out: string | null = null;
  let help = false;

  for (let i = 0; i < args.length; i++) {
    const arg = args[i];
    if (arg === undefined) continue;
    if (arg === "--lrc") lrc = true;
    else if (arg === "--json") json = true;
    else if (arg === "--proxy") proxy = true;
    else if (arg === "-o" || arg === "--out") out = args[++i] ?? null;
    else if (arg === "-h" || arg === "--help") help = true;
    else if (!arg.startsWith("-") && input === null) input = arg;
    else {
      throw new UsageError(`Opción desconocida: ${arg}`);
    }
  }

  if (help || input === null) {
    printHelp();
    process.exit(input === null ? 2 : 0);
  }

  const client = new MusicxmatchClient({ timeoutMs: 20_000, proxy });
  if (proxy)
    console.error(
      "🔀 Usando el proxy de Musify para las peticiones a Musixmatch.",
    );
  const isrc = parseIsrc(input);

  let track: TrackMetadata;
  let result: LyricsResult;

  if (isrc) {
    // ISRC flow: Musixmatch resolves artist/title/album itself.
    console.error(`📡 Resolviendo ISRC ${isrc} en Musixmatch...`);
    result = await client.findByIsrc(isrc);
    track = metadataFromResult(result, isrc);
  } else {
    const trackId = parseTrackId(input);
    if (!trackId) {
      throw new UsageError(
        "Entrada inválida. Usa un ID/URL de track de Deezer o un ISRC (12 caracteres).",
      );
    }

    // Deezer public API (no auth) gives us title/artist/album/ISRC.
    console.error(
      `📡 Obteniendo metadatos del track ${trackId} desde Deezer...`,
    );
    track = await fetchDeezerTrack(trackId);
    console.error(`✅ Track: "${track.title}" — ${track.artist.name}`);
    if (track.isrc) console.error(`   ISRC: ${track.isrc}`);

    console.error("🎵 Buscando letra en Musixmatch...");
    result = await client.find(track);
  }

  console.error(
    `✅ Letra: "${result.match?.trackName ?? track.title}" — ${
      result.match?.artistName ?? track.artist.name
    } (score ${result.match?.score ?? "N/A"})`,
  );

  await writeOutput(renderResult(track, result, { json, lrc }), out);
}

async function writeOutput(text: string, out: string | null): Promise<void> {
  if (out) {
    writeFileSync(out, text, "utf8");
    console.error(`💾 Guardado en ${out}`);
  } else {
    process.stdout.write(text);
  }
}

function renderResult(
  track: TrackMetadata,
  result: LyricsResult,
  options: { json: boolean; lrc: boolean },
): string {
  if (options.json) {
    return JSON.stringify(
      {
        track: {
          id: track.id,
          title: track.title,
          artist: track.artist.name,
          album: track.album.title,
          contributors: track.contributors,
          duration: track.duration,
          durationText: formatDuration(track.duration),
          releaseDate: track.releaseDate,
          explicit: track.explicit,
          isrc: track.isrc ?? null,
        },
        lyrics: {
          id: result.id,
          text: result.text,
          copyright: result.copyright,
          writers: result.writers,
          licence: result.licence,
          synced: result.synced,
        },
        source: {
          provider: result.provider,
          providerId: result.providerId,
          url: result.url,
          match: result.match,
        },
      },
      null,
      2,
    );
  }

  if (options.lrc) {
    const rendered = result.synced?.length ? renderLrc(track, result) : null;
    if (rendered) return rendered;
    console.error(
      "⚠️ Musixmatch no entrega letras sincronizadas a invitados; mostrando texto plano.",
    );
  }

  return renderPlain(track, result.text);
}

function formatDuration(seconds: number | null): string {
  const total = Number(seconds);
  if (!Number.isFinite(total) || total < 0) return "--:--";
  const minutes = Math.floor(total / 60);
  const secs = Math.floor(total % 60);
  return `${minutes}:${String(secs).padStart(2, "0")}`;
}

function printHelp(): void {
  console.log(`
musify-musicxmatch - Obtener letras de Musixmatch sin API key

Uso:
  pnpm --dir packages/musify-musicxmatch dev <deezer-track-id|url|isrc> [opciones]

Ejemplos:
  pnpm --dir packages/musify-musicxmatch dev 369230171
  pnpm --dir packages/musify-musicxmatch dev 369230171 --json -o believer.json
  pnpm --dir packages/musify-musicxmatch dev USUM71700626 --json

Opciones:
  --lrc           Genera LRC si hay letra sincronizada (los invitados no la reciben: cae a texto plano)
  --json          Genera JSON con metadatos completos
  --proxy         Enruta las peticiones a Musixmatch por el proxy de Musify (por defecto va directo)
  -o, --out FILE  Guarda la salida en un archivo
  -h, --help      Muestra esta ayuda

Flujo:
  1. Si la entrada es un ISRC, Musixmatch resuelve el track exacto.
  2. Si es un ID/URL de Deezer, se piden los metadatos a la API pública de Deezer.
  3. La letra se obtiene de la API web firmada de Musixmatch (sin API key).
  4. Se imprime texto plano, LRC o JSON según las opciones.
`);
}

function handleError(err: unknown): never {
  if (err instanceof MusicxmatchError) {
    const exitCode = getExitCode(err.code);
    console.error(`${err.name} [${err.code}]: ${err.message}`);
    if (err.detail) console.error(`Detalle: ${err.detail}`);
    process.exit(exitCode);
  }

  if (err instanceof Error) {
    console.error(`Error inesperado: ${err.message}`);
    console.error(err.stack);
  } else {
    console.error(`Error desconocido: ${String(err)}`);
  }
  process.exit(1);
}

function getExitCode(code: string): ExitCode {
  switch (code) {
    case "CONFIG":
    case "USAGE":
      return 2;
    case "NOT_FOUND":
    case "NO_LYRICS":
    case "INSTRUMENTAL":
      return 4;
    case "NETWORK":
    case "API":
    case "TOKEN":
    case "TIMEOUT":
      return 5;
    default:
      return 1;
  }
}

main().catch(handleError);
