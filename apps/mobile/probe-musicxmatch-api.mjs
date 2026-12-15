#!/usr/bin/env node
/**
 * Probe for the `musicxmatch-api` npm package (installed in apps/mobile).
 *
 * Goal: find out whether this library can actually fetch full lyrics,
 * keyed by the ISRC USUM71700626 (Imagine Dragons — Believer).
 *
 * Run:  cd "K:\Musify Project\musify-mobile" && node apps/mobile/probe-musicxmatch-api.mjs
 *
 * NOTE: Node-only probe (the lib uses node:crypto + node-fetch). This is a
 * throwaway test script, not an integration.
 */

import { MusixMatchAPI } from "musicxmatch-api";

const ISRC = "USUM71700626";
const api = new MusixMatchAPI();

function section(title) {
  console.log(`\n===== ${title} =====`);
}

// 1) Direct: lyrics by ISRC.
section("1) getTrackLyrics(null, ISRC)");
try {
  const res = await api.getTrackLyrics(null, ISRC);
  const inner = res?.response ?? res;
  console.log("status/invoke:", inner?.status ?? inner?.invoke);
  const lyrics = inner?.invoice ?? inner;
  const text = lyrics?.lyrics ?? null;
  const trackId = lyrics?.track?.track_id ?? null;
  console.log("track_id :", trackId);
  console.log("text     :", text ? `${text.slice(0, 300)}... (total ${text.length} chars)` : text);
} catch (error) {
  console.error("FALLÓ:", error.message);
}

// 2) Two-step: getTrack by ISRC -> track_id -> getTrackLyrics(track_id).
section("2) getTrack(null, ISRC) -> getTrackLyrics(trackId)");
try {
  const trackRes = await api.getTrack(null, ISRC);
  const track = trackRes?.response?.invoice?.track;
  console.log("track:", track ? {
    id: track.track_id,
    title: track.track_name,
    artist: track.artist?.artist_name,
    hasLyrics: track.has_lyrics,
    isrc: track.track_isrc,
  } : trackRes?.response);

  if (track?.track_id) {
    const lyricsRes = await api.getTrackLyrics(track.track_id, null);
    const inv = lyricsRes?.response?.invoice;
    const text = inv?.lyrics ?? null;
    console.log("letra (primeros 300):", text ? text.slice(0, 300) + "..." : text);
    if (text) console.log(`OK: letra completa obtenida (${text.length} chars)`);
  }
} catch (error) {
  console.error("FALLÓ:", error.message);
}

// 3) Sanity: searchTracks (exercises signing without ISRC).
section("3) searchTracks('Believer Imagine Dragons')");
try {
  const res = await api.searchTracks({ query: "Believer Imagine Dragons", page: 1 });
  const invoice = res?.response?.invoice;
  console.log("resultados:", invoice?.tracks?.length ?? "n/d");
  for (const t of (invoice?.tracks ?? []).slice(0, 3)) {
    console.log(` - ${t.artist?.artist_name} — ${t.track_name} (id ${t.track_id}, isrc ${t.track_isrc ?? "?"})`);
  }
} catch (error) {
  console.error("FALLÓ:", error.message);
}
