/**
 * Final test: does the current Musixmatch API still require the signature,
 * and can we get full lyrics by ISRC with the lib's signing + browser headers?
 *
 * Run:  node apps/mobile/probe-mxm-final.mjs
 */
import crypto from "crypto";

const UA =
  "Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/113.0.0.0 Safari/537.36";
const BASE = "https://www.musixmatch.com/ws/1.1/";
const ISRC = "USUM71700626"; // Imagine Dragons — Believer
const HEADERS = {
  "User-Agent": UA,
  Cookie: "mxm_bab=AB",
  Referer: "https://www.musixmatch.com/",
  Origin: "https://www.musixmatch.com",
  Accept: "application/json, text/plain, */*",
};

// Re-extract the secret (lib's method, applied to the current hashed chunks).
const page = await (
  await fetch("https://www.musixmatch.com/search", { headers: { "User-Agent": UA, Cookie: "mxm_bab=AB" } })
).text();
const urls = [
  ...new Set([...page.matchAll(/src="([^"]*_next[^"]*\.js)"/g)].map((m) => m[1])),
];
let key = null;
for (const u of urls) {
  const body = await (await fetch(u, { headers: { "User-Agent": UA } })).text();
  const m = body.match(/from\(\s*"(.*?)"\s*\.split/);
  if (m) {
    key = Buffer.from(m[1].split("").reverse().join(""), "base64").toString("binary");
    console.log("secret from:", u);
    break;
  }
}
console.log("key ok:", Boolean(key));

const d = new Date();
const dateStr =
  String(d.getFullYear()) + String(d.getMonth() + 1).padStart(2, "0") + String(d.getDate()).padStart(2, "0");

const call = async (label, endpoint, sign) => {
  let url = BASE + endpoint;
  if (sign && key) {
    const sig = crypto.createHmac("sha256", key).update(url + dateStr).digest("base64");
    url += "&signature=" + encodeURIComponent(sig) + "&signature_protocol=sha256";
  }
  const r = await fetch(url, { headers: HEADERS });
  const j = await r.json().catch(() => null);
  console.log(`\n=== ${label} -> HTTP ${r.status} ===`);
  return { r, j };
};

// A) track.get by ISRC, UNSIGNED + browser headers.
let { j } = await call(
  "A) track.get (isrc) UNSIGNED",
  `track.get?app_id=community-app-v1.0&format=json&track_isrc=${ISRC}`,
  false,
);
let track = j?.message?.body?.track ?? j?.invoice?.track;
if (track) {
  console.log(`track: ${track.artist?.artist_name} — ${track.track_name} (id ${track.track_id}, has_lyrics ${track.has_lyrics})`);
} else {
  console.log(JSON.stringify(j)?.slice(0, 300));
}

// B) track.lyrics.get by ISRC, SIGNED + browser headers.
await call(
  "B) track.lyrics.get (isrc) SIGNED",
  `track.lyrics.get?app_id=community-app-v1.0&format=json&track_isrc=${ISRC}`,
  true,
).then(({ j }) => {
  const ly = j?.message?.body?.lyrics ?? j?.invoice?.lyrics;
  if (ly?.lyrics) {
    console.log(`\nOK: LETRA COMPLETA vía ISRC (${ly.lyrics.length} chars)`);
    console.log(ly.lyrics.slice(0, 240).replace(/\n/g, " ⏎ "));
  } else {
    console.log(JSON.stringify(j)?.slice(0, 400));
  }
});
