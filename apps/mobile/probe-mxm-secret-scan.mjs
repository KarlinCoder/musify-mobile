/**
 * Bonus diagnostic: does the secret-extraction mechanism still exist in
 * Musixmatch's current (hashed) Next.js chunks?
 *
 * - Collects every _next chunk URL from /search
 * - Fetches each and looks for the lib's EXACT signature:
 *   /from\(\s*"(.*?)"\s*\.split/  -> reverse -> atob -> HMAC-SHA256 key
 * - If found, proves the pipeline still works by signing two real calls
 *   (track.search + track.get by ISRC) with the freshly extracted secret,
 *   replicating the lib's generateSignature() byte-for-byte.
 *
 * Run:  node apps/mobile/probe-mxm-secret-scan.mjs
 */
import crypto from "crypto";
// node-fetch isn't resolvable from this script under pnpm's layout
// (it's a dep of musicxmatch-api, not of apps/mobile). Node 26 ships a
// native fetch with the same API surface we use here.
const fetch = globalThis.fetch;

const UA =
  "Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/113.0.0.0 Safari/537.36";
const BASE = "https://www.musixmatch.com/ws/1.1/";
const ISRC = "USUM71700626"; // Imagine Dragons — Believer

// 1) Collect chunk URLs from the search page.
const page = await fetch("https://www.musixmatch.com/search", {
  headers: { "User-Agent": UA, Cookie: "mxm_bab=AB" },
});
const html = await page.text();
const urls = [
  ...new Set([...html.matchAll(/src="([^"]*_next[^"]*\.js)"/g)].map((m) => m[1])),
];
console.log(`scanning ${urls.length} chunks for the secret...`);

// 2) The lib's exact regex, run against every chunk (in parallel).
const secretRe = /from\(\s*"(.*?)"\s*\.split/;
let secret = null;
let secretUrl = null;
await Promise.all(
  urls.map(async (u) => {
    try {
      const r = await fetch(u, { headers: { "User-Agent": UA } });
      const body = await r.text();
      const m = body.match(secretRe);
      if (m && !secret) {
        secret = atob(m[1].split("").reverse().join(""));
        secretUrl = u;
        console.log(`  SECRET found in ${u}`);
      }
    } catch (e) {
      console.log(`  (fetch failed: ${u} -> ${e.message})`);
    }
  }),
);

if (!secret) {
  console.log('\nNo chunk contains the from("...").split signature.');
  console.log("=> The secret mechanism itself changed; lib is more than regex-stale.");
  process.exit(0);
}
console.log("secret (b64-decoded, binary key):", JSON.stringify(secret.slice(0, 24)) + "...");

// 3) Faithful replica of the lib's generateSignature + makeRequest.
async function signedRequest(endpoint) {
  const url = BASE + endpoint;
  const d = new Date();
  const l = d.getFullYear().toString();
  const s = String(d.getMonth() + 1).padStart(2, "0");
  const r = String(d.getDate()).padStart(2, "0");
  const sig = crypto.createHmac("sha256", secret).update(url + l + s + r).digest("base64");
  const full = url + `&signature=${encodeURIComponent(sig)}&signature_protocol=sha256`;
  const res = await fetch(full, { headers: { "User-Agent": UA, Cookie: "mxm_bab=AB" } });
  const json = await res.json().catch(() => null);
  return { status: res.status, json };
}

// 4) Real calls.
const search = await signedRequest(
  `track.search?app_id=community-app-v1.0&format=json&q=Believer+Imagine+Dragons&q_track=&q_artist=&f_has_lyrics=true&page_size=100&page=1&test=abc`,
);
console.log(`\n--- track.search -> HTTP ${search.status} ---`);
if (search.json?.invoice?.tracks?.length) {
  console.log(`resultados: ${search.json.invoice.tracks.length} (primera página, page_size 100)`);
  for (const t of search.json.invoice.tracks.slice(0, 3)) {
    console.log(` - ${t.artist?.artist_name} — ${t.track_name} (id ${t.track_id}, isrc ${t.track_isrc ?? "?"}, lyrics ${t.has_lyrics ?? "?"})`);
  }
} else {
  console.log(JSON.stringify(search.json)?.slice(0, 300));
}

const get = await signedRequest(
  `track.get?app_id=community-app-v1.0&format=json&track_isrc=${ISRC}`,
);
console.log(`\n--- track.get (isrc=${ISRC}) -> HTTP ${get.status} ---`);
const tr = get.json?.invoice?.track;
if (tr) {
  console.log(`track: ${tr.artist?.artist_name} — ${tr.track_name} (id ${tr.track_id}, has_lyrics ${tr.has_lyrics})`);
} else {
  console.log(JSON.stringify(get.json)?.slice(0, 300));
}

const lyrics = await signedRequest(
  `track.lyrics.get?app_id=community-app-v1.0&format=json&track_isrc=${ISRC}`,
);
console.log(`\n--- track.lyrics.get (isrc=${ISRC}) -> HTTP ${lyrics.status} ---`);
const ly = lyrics.json?.invoice?.lyrics;
if (ly?.lyrics) {
  console.log(`OK: letra completa vía ISRC (${ly.lyrics.length} chars)`);
  console.log(ly.lyrics.slice(0, 200).replace(/\n/g, " ⏎ ") + " ...");
} else {
  console.log(JSON.stringify(lyrics.json)?.slice(0, 400));
}
