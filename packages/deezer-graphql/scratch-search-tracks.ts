/* Scratch: prueba de búsqueda de canciones con el cliente TTL (eliminar al terminar). */
import * as fs from "fs";
import * as path from "path";
import { fileURLToPath } from "url";
import { createDeezerGraphQLAuth } from "./src/client";

const here = path.dirname(fileURLToPath(import.meta.url));
const arlEnv =
  (fs.readFileSync(path.resolve(here, "..", "..", "apps", "mobile", ".env"), "utf8").match(
    /^EXPO_PUBLIC_DEEZER_ARL\s*=\s*(.+)\s*$/m,
  ) || [])[1];
const arlChat =
  "8f9808a9663a00952cf095564daf671fce7411f9922f745170de7cac78b45b4d3b95e1b4e8f684dff1c368cc8037c30ad9a32312f88e856196671ba4325ae21369d63dc3100462393a3695b4cb6ad5bd86045a4d77c50909b552bd21e6c2ab55";

const SEARCH_TRACKS = `{
  search(query: "daft punk") {
    results {
      tracks(first: 5) {
        edges {
          node {
            id
            title
            duration
            isExplicit
            album {
              displayTitle
            }
          }
        }
      }
    }
  }
}`;

async function probe(label: string, arl: string) {
  const client = createDeezerGraphQLAuth(arl, {});
  const t0 = Date.now();
  try {
    const r = await client.run(SEARCH_TRACKS);
    const edges = r?.search?.results?.tracks?.edges ?? [];
    const nodes = edges.map((e: any) => e.node).filter(Boolean);
    console.log(`\n== ${label} (${Date.now() - t0}ms, jwtTtlSeconds=${client.jwtTtlSeconds}) ==`);
    if (nodes.length === 0) {
      console.log("  sin nodos ->", JSON.stringify(r).slice(0, 300));
      return;
    }
    for (const n of nodes) {
      console.log(
        `  • ${n.title} — ${n.album?.displayTitle ?? "?"} (${Math.round((n.duration ?? 0) / 1000)}s, id=${n.id})`,
      );
    }
    // Reintento inmediato: mismo JWT (sin re-fetch), para ver el refresco TTL en vivo
    const r2 = await client.run(SEARCH_TRACKS);
    const ok2 = (r2?.search?.results?.tracks?.edges ?? []).some((e: any) => e.node);
    console.log(`  2.ª ejecución con el mismo JWT: ${ok2 ? "OK" : "degradada"} (jwtTtlSeconds=${client.jwtTtlSeconds})`);
  } catch (e: any) {
    console.log(`\n== ${label} == ❌ ${e.message?.slice(0, 200)}`);
  }
}

await probe("ARL .env", arlEnv);
await probe("ARL del chat", arlChat);
