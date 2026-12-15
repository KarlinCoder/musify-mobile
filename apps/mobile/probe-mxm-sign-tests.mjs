/**
 * Controlled tests to pin down why the old-style signed calls return 503.
 *
 * Run:  node apps/mobile/probe-mxm-sign-tests.mjs
 */
import crypto from "crypto";

const UA =
  "Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/113.0.0.0 Safari/537.36";
const BASE = "https://www.musixmatch.com/ws/1.1/";
const ep = "track.get?app_id=community-app-v1.0&format=json&track_id=145501230";
const url = BASE + ep;

const show = (label, res) => {
  console.log(`${label} -> HTTP ${res.status}`);
};

// 1) Unsigned
let r = await fetch(url, { headers: { "User-Agent": UA, Cookie: "mxm_bab=AB" } });
let b = await r.text();
show("1) unsigned      ", r);
console.log("   ", b.slice(0, 200));

// 2) Re-extract the secret the same way the lib does.
const page = await (
  await fetch("https://www.musixmatch.com/search", {
    headers: { "User-Agent": UA, Cookie: "mxm_bab=AB" },
  })
).text();
const urls = [
  ...new Set([...page.matchAll(/src="([^"]*_next[^"]*\.js)"/g)].map((m) => m[1])),
];
let secretB64 = null;
for (const u of urls) {
  const body = await (await fetch(u, { headers: { "User-Agent": UA } })).text();
  const m = body.match(/from\(\s*"(.*?)"\s*\.split/);
  if (m) {
    secretB64 = m[1].split("").reverse().join("");
    console.log("\nsecret chunk:", u);
    break;
  }
}
if (!secretB64) {
  console.log("no secret found, aborting");
  process.exit(0);
}
// Node's atob === Buffer base64 -> binary string.
const key = Buffer.from(secretB64, "base64").toString("binary");
const d = new Date();
const dateStr =
  String(d.getFullYear()) +
  String(d.getMonth() + 1).padStart(2, "0") +
  String(d.getDate()).padStart(2, "0");

const trySig = async (label, message, extraHeaders = {}) => {
  const sig = crypto.createHmac("sha256", key).update(message).digest("base64");
  const full =
    url +
    "&signature=" +
    encodeURIComponent(sig) +
    "&signature_protocol=sha256";
  r = await fetch(full, {
    headers: { "User-Agent": UA, Cookie: "mxm_bab=AB", ...extraHeaders },
  });
  b = await r.text();
  show(label, r);
  console.log("   ", b.slice(0, 300));
};

// 3) Old-style: full URL + date string
await trySig("3) url+date      ", url + dateStr);
// 4) Endpoint only + date
await trySig("4) endpoint+date ", ep + dateStr);
// 5) Old-style but with browser-like headers
await trySig("5) url+date+hdrs ", url + dateStr, {
  Referer: "https://www.musixmatch.com/",
  Origin: "https://www.musixmatch.com",
  Accept: "application/json, text/plain, */*",
});
