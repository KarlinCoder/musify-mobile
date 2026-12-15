/**
 * Debug probe: what does https://www.musixmatch.com/search actually look
 * like to musicxmatch-api's scraper? (its regex expects a
 * /_next/static/chunks/pages/_app-*.js script tag).
 */
const USER_AGENT =
  "Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/113.0.0.0 Safari/537.36";

const url = "https://www.musixmatch.com/search";
const res = await fetch(url, {
  headers: { "User-Agent": USER_AGENT, Cookie: "mxm_bab=AB" },
});
console.log("HTTP", res.status, res.headers.get("content-type"));
const html = await res.text();
console.log("HTML length:", html.length);

// The lib's exact regex.
const libRegex = /src="([^"]*\/_next\/static\/chunks\/pages\/_app-[^"]+\.js)"/;
console.log("lib regex match:", html.match(libRegex)?.[0] ?? "NO MATCH");

// What _next chunk URLs actually appear in the page?
const chunks = [...html.matchAll(/src="([^"]*_next[^"]*)"/g)].map((m) => m[1]);
console.log(`found ${chunks.length} _next src="..." URLs: (first 8)`);
for (const c of chunks.slice(0, 8)) console.log("  ", c);

// Any app-chunk-like URLs regardless of path shape?
const appLike = [...html.matchAll(/"([^"]*_app[^"]*\.js)"/g)].map((m) => m[1]);
console.log(`"_app*" URLs (${appLike.length}): (first 5)`);
for (const c of appLike.slice(0, 5)) console.log("  ", c);

// Is this even the app HTML or a bot-wall / redirect page?
const title = html.match(/<title[^>]*>([^<]*)<\/title>/i)?.[1] ?? "(sin <title>)";
console.log("page title:", title);
console.log(
  "has __NEXT_DATA__:", html.includes("__NEXT_DATA__"),
  "has <html>:", html.includes("<html"),
  "length sanity (bot-wall?):", html.length < 2000 ? "SOSPECHOSO: muy corto" : "ok",
);
