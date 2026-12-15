/**
 * Quick manual probe for musify-lyricfind (run: `pnpm dev:test`).
 *
 * No test suite in this repo; this is a one-off script that exercises the
 * public (no-credentials) path against the live LyricFind API.
 */

import { createLyricFindClient } from "./index";

async function main(): Promise<void> {
  const isrc = process.argv[2] ?? "USUM71700626"; // Imagine Dragons — Believer

  const client = createLyricFindClient({ showLogs: true });

  const result = await client.findByIsrc(isrc);

  console.log("== metadata ==");
  console.log(result.metadata);
  console.log("== matchedByIsrc ==", result.matchedByIsrc);
  console.log("== best ==");
  console.log(result.best);
  console.log("== url ==", result.url);
  console.log(`== ${result.tracks.length} rows ==`);

  try {
    await client.getLyrics(result.best!, {});
  } catch (error) {
    // Expected in Option 3: no credentials.
    console.log("\n== getLyrics (expected AuthRequired) ==");
    console.log(error);
  }
}

main().catch((error) => {
  console.error(error);
  process.exit(1);
});
