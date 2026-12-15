/**
 * E2E + unit test for musify-musicxmatch.
 * Run with: pnpm --dir packages/musify-musicxmatch dev:test
 */

import { createHmac } from "node:crypto";
import { MusicxmatchClient, parseLrc, parseRichsync, parseIsrc } from "./index";
import { DEFAULT_CLIENT_KEY, hmacSha256, sha256 } from "./signing";
import type { TrackMetadata } from "./types";

function toHex(bytes: Uint8Array): string {
  return [...bytes].map((byte) => byte.toString(16).padStart(2, "0")).join("");
}

function check(label: string, actual: unknown, expected: unknown): void {
  const actualText = String(actual);
  const expectedText = String(expected);
  if (actualText !== expectedText) {
    throw new Error(`${label}: esperado ${expectedText}, recibido ${actualText}`);
  }
}

function checkSigning(): void {
  check(
    "SHA-256('abc')",
    toHex(sha256(new TextEncoder().encode("abc"))),
    "ba7816bf8f01cfea414140de5dae2223b00361a396177a9cb410ff61f20015ad",
  );

  const payloads = [
    "",
    "abc",
    "Primer plano: ñandú, corazón, 🎵",
    "x".repeat(200),
  ];

  for (const payload of payloads) {
    const expected = createHmac("sha256", DEFAULT_CLIENT_KEY)
      .update(payload, "utf8")
      .digest("hex");
    check(
      `HMAC-SHA256(${payload.length} bytes)`,
      toHex(hmacSha256(DEFAULT_CLIENT_KEY, payload)),
      expected,
    );
  }

  console.log("✅ Firma HMAC-SHA256 (JS puro) coincide con node:crypto");
}

function checkParsers(): void {
  check("ISRC normalizado", parseIsrc("us-um7-17-00626"), "USUM71700626");
  check("ISRC inválido", parseIsrc("USUM7170062X"), null);

  const lrc = parseLrc("[00:12.34]Hello\n[00:15.00][00:20.00]World");
  check("LRC líneas", lrc?.length, 3);
  check("LRC ms 1", lrc?.[0]?.milliseconds, 12_340);
  check("LRC ms 2", lrc?.[1]?.milliseconds, 15_000);
  check("LRC ms 3", lrc?.[2]?.milliseconds, 20_000);
  check("LRC texto", lrc?.[2]?.line, "World");

  const richsync = parseRichsync(
    JSON.stringify([
      {
        ts: 1.5,
        te: 3,
        l: "Hello world\n",
        x: [
          { c: { t: "Hello " }, o: 0 },
          { c: { t: "world" }, o: 10 },
        ],
      },
    ]),
  );
  check("Richsync líneas", richsync?.length, 1);
  check("Richsync ms", richsync?.[0]?.milliseconds, 1_500);
  check("Richsync duración", richsync?.[0]?.duration, 1_500);
  check("Richsync texto", richsync?.[0]?.line, "Hello world");

  console.log("✅ Parsers LRC / richsync / ISRC");
}

async function checkE2e(): Promise<void> {
  const client = new MusicxmatchClient({ timeoutMs: 20_000 });

  // 1) ISRC exacto
  console.log("\n1) findByIsrc(USUM71700626)...");
  const byIsrc = await client.findByIsrc("USUM71700626");
  check("ISRC providerId", byIsrc.providerId, 361856721);
  check("ISRC track", byIsrc.match?.trackName, "Believer");
  check("ISRC artist", byIsrc.match?.artistName, "Imagine Dragons");
  check("ISRC score", byIsrc.match?.score, 100);
  if (!byIsrc.text.includes("First things first")) {
    throw new Error("La letra por ISRC no parece la de Believer.");
  }
  console.log(
    `   ✅ ${byIsrc.match?.trackName} — ${byIsrc.match?.artistName} | ${byIsrc.text.length} chars`,
  );
  console.log(`   URL: ${byIsrc.url}`);
  console.log(`   Writers: ${byIsrc.writers ?? "N/A"}`);
  console.log(`   Copyright: ${byIsrc.copyright ?? "N/A"}`);
  console.log(`   Sincronizada: ${byIsrc.synced ? "sí" : "no (guest)"}`);

  // 2) track.get por ISRC
  console.log("\n2) getByIsrc(USUM71700626)...");
  const track = await client.getByIsrc("USUM71700626");
  if (!track) throw new Error("getByIsrc devolvió null.");
  check("getByIsrc isrc", track.isrc, "USUM71700626");
  check("getByIsrc duration", track.duration, 204);
  console.log(
    `   ✅ ${track.trackId} | ${track.trackName} | ${track.duration}s | hasLyrics=${track.hasLyrics}`,
  );

  // 3) Búsqueda por título/artista
  console.log("\n3) search(Believer / Imagine Dragons)...");
  const results = await client.search({
    title: "Believer",
    artist: "Imagine Dragons",
  });
  if (results.length === 0) throw new Error("search no devolvió resultados.");
  const exact = results.find((item) => item.isrc === "USUM71700626");
  if (!exact) throw new Error("search no incluyó el ISRC de Believer.");
  console.log(`   ✅ ${results.length} resultados; exacto: ${exact.trackId}`);

  // 4) find() con metadatos (sin ISRC → fallback a búsqueda)
  console.log("\n4) find() sin ISRC...");
  const metadata: TrackMetadata = {
    id: "369230171",
    title: "Believer",
    duration: 204,
    releaseDate: "2017-06-09",
    explicit: false,
    contributors: ["Imagine Dragons"],
    artist: { name: "Imagine Dragons" },
    album: { id: null, title: "Evolve", releaseDate: "2017-06-09" },
  };
  const bySearch = await client.find(metadata);
  check("find providerId", bySearch.providerId, 361856721);
  console.log(
    `   ✅ ${bySearch.match?.trackName} | score ${bySearch.match?.score} | delta ${bySearch.match?.durationDelta}s`,
  );
}

async function main(): Promise<void> {
  checkSigning();
  checkParsers();
  await checkE2e();
  console.log("\n🎉 Todo OK");
}

main().catch((error) => {
  console.error("\n❌ Error:", error instanceof Error ? error.message : String(error));
  if (error instanceof Error && "detail" in error) {
    console.error("Detalle:", String((error as { detail?: unknown }).detail));
  }
  process.exit(1);
});
