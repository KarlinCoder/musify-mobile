# Diseño: `packages/musify-musixmatch` — letras completas de Musixmatch sin API key, con clave de firma descubierta en vivo

Fecha: 2026-12-14 — aprobado por el usuario ("dale") tras el brainstorm.

## Intención y por qué

- La lib npm `musicxmatch-api@1.0.1` (ya instalada en `apps/mobile`) está rota contra el sitio actual (regex de chunk obsoleta, faltan cabeceras de navegador, tipos de respuesta desactualizados) — ver `apps/mobile/probe-mxm-*.mjs`.
- Pero el mecanismo subyacente **sigue vivo** (probado en vivo hoy): la clave de firma se extrae de los chunks del sitio (`from("...").split` → revertir → base64), la firma es HMAC-SHA256 de `url + aammmdd` con `signature_protocol=sha256`, y las respuestas vienen en `message.body.*` con `message.header.status_code`.
- Entregar esa técnica como paquete propio: **letra completa por ISRC / track_id, sin API key**, robusta a rotación de clave.

## Objetivos

- Paquete `packages/musify-musixmatch`, TS expuesto directo (sin build step, igual que los demás `packages/*`).
- React Native compatible: solo `fetch`, cero dependencias Node (`node:crypto` prohibido).
- `getLyrics` (ISRC o track_id), `getTrack`, `searchTracks`.
- Descubrimiento de clave en vivo + fallback a la clave embebida + retry automático en 401 `invalid_signature`.
- CLI de probe en vivo + README (estilo `musify-musicxmatch` / `musify-lyricfind`).

## No objetivos / anti objetivos

- No duplicar todo el catálogo de la lib rota (artist/album/translations) — API mínima.
- **No integrar en el screen de lyrics ahora** (decisión del usuario: el paquete es la entrega).
- No parchear `musicxmatch-api` en `node_modules`.
- No romper ni tocar `musify-musicxmatch` (sigue siendo el proveedor de letras completo de la app).

## Restricciones conocidas (probadas hoy)

| Hallazgo | Consecuencia en el diseño |
|---|---|
| El chunk `_app-*.js` ya no existe; los chunks son `<hash>.js` en CDN `s.mxmcdn.net/mxm-com/prod/<ver>/_next/static/chunks/` | El descubrimiento recolecta **todas** las URLs `src="…/_next/…*.js"` de la página y las escanea, sin presuponer `_app`. |
| Las llamadas a `/ws/1.1/*` sin cabeceras `Referer`/`Origin` → **503** del proxy (HTML "hostname doesn't match") | El client siempre envía `Referer` + `Origin` + `User-Agent`. |
| Sin firma → **401** `{"hint":"invalid_signature"}` | La firma es obligatoria; si la clave embebida quedó rota, el 401 dispara re-descubrimiento y un solo retry. |
| La clave extraída hoy (`f27d192c…`) es **idéntica** a la embebida en `musify-musicxmatch` | El fallback embebido es una red de seguridad, no una segunda fuente de verdad. |
| En app, el proxy Musify recheta cualquier URL cuyo path contenga `search` (`PROXY_UNREACHABLE`) | El fetch de página/chunks (`/search`) debe usar el truco `%73` cuando se rutea por proxy (ya implementado en `shared`/`deezer-public-sdk`; el client acepta un `fetch` ya envuelto). |
| Envolvente de respuesta: `message.body.*` + `message.header.status_code` (no `invoice.*`) | El parser lee `message.body` y cae a `invoice`/raíz por resiliencia. |

## Enfoques (elegido vs. descartados)

1. **Elegido — paquete propio RN-compatible** (`musify-musixmatch`): espeja `musify-musicxmatch` (SHA-256/HMAC/base64 puros ya escritos allí, reutilizados por copia), descubre la clave en vivo y degrada a fallback embebido. Aporta lo que la lib rota no puede: funcionar hoy y sobrevivir rotaciones.
2. *Parchear `musicxmatch-api` en `node_modules`* — descartado: no reproducible (se pierde al reinstalar), y sigue dependiendo de `node:crypto`/`node-fetch` (imposible en RN).
3. *Port Node-only de la lógica corregida* — descartado: mismo problema de RN que 2.

## Decisiones del constructor (llamadas mías, no del usuario)

- Nombre: `musify-musixmatch` (con "xi", distinto de `musify-musicxmatch`).
- `app_id` por defecto: `mxm-com-v1.0` (probado en app vía proxy por `musify-musicxmatch`); configurable. La variante `community-app-v1.0` también funciona (probada hoy) y es válida como override.
- Fecha de firma en **UTC** `YYYYMMDD` (coherente con `musify-musicxmatch`; ambas variantes probadas hoy funcionan).
- Caché de clave descubierta: TTL 15 min, solo en memoria.
- `clientKey` explícito en options **salta** el descubrimiento (para tests/proxies que ya saben la clave).
- Estructura de archivos espejo de `musify-musicxmatch`: `index.ts`, `types.ts`, `errors.ts`, `format.ts`, `signing.ts`, `key.ts` (nuevo), `client.ts` (nuevo nombre para el módulo del client), `cli.ts`, `test.ts`.

## Refinamientos tras los probes de hoy (probado en vivo)

- `musify-musicxmatch` **ya** envía `Referer`/`Origin` y lee `message.body` — los probes confirman que esos requisitos están cubiertos; el paquete nuevo los espeja, no los descubre.
- Llamada firmada **sin** `token.get` de invitado devuelve **200** (probe B): el client nuevo es más lean — sin ciclo de vida de token, solo firma. El 401 `invalid_signature` pasa a ser el único trigger de re-descubrimiento de clave.
- La clave descubierta hoy es **idéntica** a la embebida en el hermano → el descubrimiento vivo es póliza contra rotaciones; el fallback embebido es red de seguridad natural.
- Formato web de `track.lyrics.get`: `message.body.lyrics.lyrics` (texto en `.lyrics`, no `.lyrics_body` de la API clásica); `track.get` trae `artist` anidado (`artist.artist_name`). El parser acepta ambos formatos por resiliencia.
- Params que funcionaron en vivo: `app_id=...&format=json` (+`q_track`/`q_artist`/`s_track_rating=desc` en search).

## Fuera del alcance de este doc

- Integración en `apps/mobile/src/screens/lyrics/[trackId]/index.tsx` (seguimiento posterior, si se pide).
- Limpieza de `musicxmatch-api`, `@mjba/lyrics` y scripts `probe-*.mjs` de `apps/mobile` (se propone al final, con visto bueno).
