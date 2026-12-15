#!/usr/bin/env node
/**
 * Proof-of-concept probe for the `@mjba/lyrics` npm package.
 *
 * The goal: check whether this package actually fetches lyrics so we could
 * use it as a full-lyrics provider. Run from anywhere:
 *
 *   pnpm --dir apps/mobile node .probe-mjba-lyrics.mjs
 *   (or) node .probe-mjba-lyrics.mjs   (from the repo root, since apps/mobile has it)
 */

import { createRequire } from "node:module";

// apps/mobile owns the devDependency, so resolve it from there.
const req = createRequire(
  process.cwd() + "/apps/mobile/package.json",
);

console.log("== @mjba/lyrics probe ==");
console.log("Resolving @mjba/lyrics from apps/mobile ...");

let mod;
try {
  mod = req("@mjba/lyrics");
} catch (error) {
  console.error("No se pudo importar @mjba/lyrics:", error.message);
  process.exit(1);
}

console.log("Exports:", Object.keys(mod));
console.log("Default export:", "default" in mod ? typeof mod.default : "none");

// The package's own description says it's deprecated. Check what it actually has.
const notice = mod.REMOVED_NOTICE ?? mod.default ?? null;
console.log("\n-- REMOVED_NOTICE / default --");
console.log(JSON.stringify(notice));

// Look for anything that *could* fetch lyrics.
const candidates = ["getLyrics", "search", "query", "fetch", "default", "lyrics"];
console.log("\n-- Candidate API surface --");
for (const name of candidates) {
  console.log(`${name}: ${name in mod ? typeof mod[name] : "absente"}`);
}

// Try to call it like a lyrics library would.
console.log("\n-- Intent de obtener letra (ISRC USUM71700626, Believer) --");
try {
  const anyFn = mod.default ?? mod.getLyrics ?? mod.search ?? mod.query ?? null;
  if (typeof anyFn === "function") {
    const result = await anyFn("USUM71700626", {
      title: "Believer",
      artist: "Imagine Dragons",
    });
    console.log("Resultado:", JSON.stringify(result, null, 2));
  } else {
    console.log(
      "No hay ninguna función pública. No es posible obtener una letra con este paquete.",
    );
    console.log(
      "\nEl paquete @mjba/lyrics está deprecado: su código fue eliminado y solo expone",
    );
    console.log(
      "una notación. Ver package.json (description) y dist/index.mjs (solo REMOVED_NOTICE).",
    );
  }
} catch (error) {
  console.error("Error al llamarlo:", error);
}

console.log("\n== Conclusión ==");
console.log(
  "El paquete @mjba/lyrics no puede usarse para obtener letras. Su propia",
);
console.log("documentación lo marca como deprecado y el bundle solo exporta",);
console.log("REMOVED_NOTICE. No hay API, no hay fetch, no hay nada que probar.",);
process.exit(0);
