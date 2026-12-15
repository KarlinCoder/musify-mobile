#!/usr/bin/env node
/**
 * CLI entry point for musify-lyricfind.
 *
 * Usage:
 *   pnpm --dir packages/musify-lyricfind dev <isrc> [options]
 *
 * Resolves the ISRC to metadata (Deezer public API by default), searches
 * LyricFind, and prints the best match with availability flags + snippet +
 * public URL. No credentials are required for any of that (Option 3).
 *
 * Options:
 *   --proxy                 enable the Musify proxy (wrapRequests)
 *   --json                  print the full JSON result
 *   --all [n]               show up to `n` matches (default: best only)
 *   --title <t>             supply metadata to skip the Deezer resolver
 *   --artist <a>
 *   --territory <us>        LyricFind territory param
 */

import { createLyricFindClient, formatDuration, parseIsrc } from "./index";
import { LyricFindError, AuthRequiredError, NoMatchError } from "./errors";
import type { ExitCode, LyricFindResult, TrackMetadata } from "./types";

interface CliArgs {
  isrc: string | null;
  proxy: boolean;
  json: boolean;
  all: number;
  territory?: string;
  title?: string;
  artist?: string;
}

function parseArgs(argv: string[]): CliArgs {
  const args: CliArgs = {
    isrc: null,
    proxy: false,
    json: false,
    all: 0,
  };

  for (let i = 0; i < argv.length; i += 1) {
    const token = argv[i];
    switch (token) {
      case "--proxy":
        args.proxy = true;
        break;
      case "--json":
        args.json = true;
        break;
      case "--all":
        args.all = argv[i + 1] ? Number(argv[i + 1]) : 5;
        if (argv[i + 1]) i += 1;
        break;
      case "--territory":
        args.territory = argv[++i];
        break;
      case "--title":
        args.title = argv[++i];
        break;
      case "--artist":
        args.artist = argv[++i];
        break;
      default:
        if (token && !token.startsWith("--") && !args.isrc) {
          args.isrc = token;
        } else if (token && token.startsWith("-")) {
          throw new LyricFindError("USAGE", `Opción desconocida: ${token}`);
        }
        break;
    }
  }

  return args;
}

function toExitCode(error: unknown): ExitCode {
  if (error instanceof LyricFindError) {
    switch (error.code) {
      case "USAGE":
      case "CONFIG":
        return 2;
      case "NO_MATCH":
        return 4;
      case "AUTH_REQUIRED":
        return 5;
      default:
        break;
    }
    if (error instanceof NoMatchError) return 4;
    if (error instanceof AuthRequiredError) return 5;
    if (error.code.startsWith("HTTP_") || error.code === "NETWORK") return 5;
  }
  return 1;
}

function wrapText(text: string, width = 72): string {
  const words = text.split(/\s+/);
  const lines: string[] = [];
  let line = "";
  for (const word of words) {
    if (line.length + word.length + 1 > width && line) {
      lines.push(line);
      line = word;
    } else {
      line = line ? `${line} ${word}` : word;
    }
  }
  if (line) lines.push(line);
  return lines.join("\n");
}

function renderHuman(
  isrc: string,
  metadata: TrackMetadata,
  result: LyricFindResult,
  limit: number,
): string {
  const out: string[] = [];
  out.push(`ISRC: ${isrc}`);
  out.push(`Metadatos: ${metadata.artist.name ?? "?"} — ${metadata.title}`);
  out.push(
    `Coincidencia exacta por ISRC: ${result.matchedByIsrc ? "sí" : "no"}`,
  );
  out.push("");

  const shown = limit > 0 ? result.tracks.slice(0, limit) : result.tracks.slice(0, 1);
  shown.forEach((t, idx) => {
    const header = idx === 0 ? "Mejor coincidencia" : `Opción ${idx + 1}`;
    out.push(`${header} [${t.match.kind}]`);
    out.push(`  ${t.artist ?? "?"} — ${t.title ?? "?"}`);
    out.push(
      `  viewable: ${t.viewable ? "sí" : "no"}   lrc: ${
        t.hasLrc ? "sí" : "no"
      }   dur: ${formatDuration(t.duration)}`,
    );
    if (t.providerIds.deezer) {
      out.push(`  deezer: ${t.providerIds.deezer}`);
    }
    if (t.url) out.push(`  url: ${t.url}`);
    if (t.snippet) {
      out.push(
        `  snippet: ${wrapText(t.snippet).split("\n").join("\n          ")}`,
      );
    }
    out.push("");
  });

  out.push(
    "Nota: la letra completa requiere credenciales (token / apiKey+displayKey).",
  );
  return out.join("\n");
}

async function main(): Promise<void> {
  const args = parseArgs(process.argv.slice(2));

  if (!args.isrc) {
    console.error("Uso: pnpm --dir packages/musify-lyricfind dev <isrc> [opciones]");
    process.exit(2);
    return;
  }

  const isrc = parseIsrc(args.isrc);
  if (!isrc) {
    console.error(`ISRC inválido: ${args.isrc}`);
    process.exit(2);
    return;
  }

  const client = createLyricFindClient({
    proxy: args.proxy ? { wrapRequests: true } : undefined,
    showLogs: args.json,
  });

  const metadata: TrackMetadata | undefined =
    args.title || args.artist
      ? {
          id: null,
          title: args.title ?? "",
          duration: null,
          releaseDate: null,
          explicit: false,
          contributors: [],
          artist: { name: args.artist ?? null },
          album: { id: null, title: null, releaseDate: null },
          isrc,
        }
      : undefined;

  const result = await client.findByIsrc(isrc, metadata ? { metadata } : {});

  if (args.json) {
    console.log(JSON.stringify(result, null, 2));
  } else {
    console.log(renderHuman(isrc, result.metadata, result, args.all));
  }

  process.exit(0);
}

main()
  .catch((error: unknown) => {
    if (error instanceof LyricFindError) {
      console.error(`[${error.code}] ${error.message}`);
      if (error.detail) console.error(`  ${error.detail}`);
      if (error instanceof AuthRequiredError) {
        console.error(`  Necesita: ${error.requires.join(" o ")}`);
      }
      process.exit(toExitCode(error));
      return;
    }
    console.error(error);
    process.exit(1);
  });
