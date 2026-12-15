# musify-musicxmatch

Obtiene letras de **Musixmatch sin API key** usando la API web firmada que consume el propio sitio (`https://www.musixmatch.com/ws/1.1/*`).

- Sin dependencias de producción y sin API key ni registro.
- **Compatible con React Native / Expo**: usa `fetch`, `URL`, `URLSearchParams` y `AbortController`; la firma HMAC-SHA256 está implementada en JavaScript puro (sin `node:crypto`).
- Búsqueda exacta por **ISRC** y fallback por título/artista con puntuación de candidatos.
- Salida en texto plano, JSON o LRC (si hubiera letra sincronizada).
- TypeScript estricto.

> Uso educativo. Respeta los términos de servicio de Musixmatch y la licencia de las letras.

## Requisitos

- Node.js 20 o superior (probado con Node 22+).
- pnpm gestionado por el workspace de `musify-mobile` (ejecuta los comandos desde la raíz del monorepo).

## Instalación

```bash
cd "K:\Musify Project\musify-mobile"
pnpm install
```

El paquete vive en `packages/musify-musicxmatch` y no tiene dependencias de producción.

## CLI

Desde la raíz del monorepo:

```bash
pnpm --dir packages/musify-musicxmatch dev <deezer-track-id|deezer-url|isrc> [opciones]
```

La entrada puede ser:

- Un **ID de track de Deezer** (`528330441`).
- Una **URL de Deezer** (`https://www.deezer.com/track/528330441`).
- Un **ISRC** (`USUM71700626`); en ese caso Musixmatch resuelve el track exacto sin consultar Deezer.

### Opciones

| Opción           | Descripción                                                                                                                        |
| ---------------- | ---------------------------------------------------------------------------------------------------------------------------------- |
| `--lrc`          | Intenta generar LRC sincronizado. Los invitados de Musixmatch no reciben subtítulos (403), así que cae a texto plano con un aviso. |
| `--json`         | Genera JSON con metadatos del track, letra, créditos, sincronía y datos del match.                                                 |
| `--proxy`        | Enruta las peticiones a Musixmatch por el proxy de Musify (`wrapWithProxy`). Por defecto van directo.                               |
| `-o, --out FILE` | Guarda la salida en `FILE` en lugar de escribirla en la terminal.                                                                  |
| `-h, --help`     | Muestra la ayuda.                                                                                                                  |

### Ejemplos

```bash
# Texto plano por ID de Deezer
pnpm --dir packages/musify-musicxmatch dev 528330441

# Por ISRC (resolución exacta)
pnpm --dir packages/musify-musicxmatch dev USUM71700626

# JSON a archivo
pnpm --dir packages/musify-musicxmatch dev USUM71700626 --json -o believer.json

# LRC (si existiera; hoy cae a texto plano)
pnpm --dir packages/musify-musicxmatch dev 528330441 --lrc -o believer.lrc

# A través del proxy de Musify (si la red local no alcanza Musixmatch o hay CORS en web)
pnpm --dir packages/musify-musicxmatch dev 528330441 --proxy
```

Ejemplo de JSON (Believer — Imagine Dragons, resuelto por ISRC):

```json
{
  "track": {
    "id": "361856721",
    "title": "Believer",
    "artist": "Imagine Dragons",
    "album": "Evolve",
    "contributors": ["Imagine Dragons"],
    "duration": 204,
    "durationText": "3:24",
    "releaseDate": null,
    "explicit": false,
    "isrc": "USUM71700626"
  },
  "lyrics": {
    "id": 361856721,
    "text": "First things first, I′ma say all the words inside my head...",
    "copyright": null,
    "writers": "Alexander Grant, Joshua Mosser, Daniel Sermon, Daniel Reynolds, Benjamin Mckee",
    "licence": null,
    "synced": null
  },
  "source": {
    "provider": "musicxmatch",
    "providerId": 361856721,
    "url": "https://www.musixmatch.com/lyrics/Imagine-Dragons/Believer",
    "match": {
      "trackName": "Believer",
      "artistName": "Imagine Dragons",
      "albumName": "Evolve",
      "duration": 204,
      "score": 100,
      "durationDelta": 0
    }
  }
}
```

## Códigos de salida

| Código | Significado                                                           |
| ------ | --------------------------------------------------------------------- |
| `0`    | Éxito.                                                                |
| `2`    | Error de uso o de configuración (entrada inválida, timeout inválido). |
| `4`    | Track no encontrado, sin letra o instrumental.                        |
| `5`    | Error de red/API/token (timeout, HTTP 403, respuesta no JSON).        |
| `1`    | Error inesperado.                                                     |

## Cómo funciona

1. **Firma de las peticiones.** Cada llamada a `www.musixmatch.com/ws/1.1/*` se firma como en la web:
   `signature = base64(HMAC-SHA256(clientKey, urlNormalizada + YYYYMMDD))` con
   `signature_protocol=sha256`. La `clientKey` está embebida (ofuscada) en el bundle del sitio y vive en `src/signing.ts`.
2. **Token de invitado.** `token.get` (firmado) devuelve un `usertoken` temporal; se cachea ~9 minutos y se refresca una vez si la API responde `401`.
3. **Resolución del track.**
   - Si hay **ISRC**: `track.get?track_isrc=...` devuelve el track exacto.
   - Si no: `track.search?q_track=&q_artist=&s_track_rating=desc` (20 resultados) y se puntúan.
4. **Puntuación de candidatos.** Título 55 %, artista 25 %, álbum 8 %, duración 10 % (`track_length`) y +2 si tiene subtítulos. Se exige título ≥ 0.7, artista ≥ 0.65, score total ≥ 60 y que no sea instrumental. Los `feat.` se ignoran al comparar artistas.
5. **Letra.** `track.lyrics.get?track_id=...` devuelve la letra plana completa y los créditos (`writer_list`). Se intenta además `track.subtitle.get` (LRC) y `track.richsync.get`, pero como invitado responden `403`: `synced` queda en `null`.

### Detalles de la firma

```ts
import { signUrl } from "./signing";

const signed = signUrl(
  "https://www.musixmatch.com/ws/1.1/token.get?user_language=en&app_id=mxm-com-v1.0",
);
// -> ...&signature=<base64>&signature_protocol=sha256
```

- `app_id` de la web: `mxm-com-v1.0`.
- La firma se calcula sobre la URL **sin** `signature`/`signature_protocol`, con los espacios como `+`, añadiendo la fecha UTC `YYYYMMDD`.
- SHA-256, HMAC-SHA256 y base64 están implementados en `src/signing.ts` (JS puro, sin dependencias).

## Limitaciones

- **Letras sincronizadas:** `track.subtitle.get` y `track.richsync.get` devuelven `403` para invitados. Solo se obtiene letra plana. `--lrc` cae a texto plano.
- **Rate limits:** los endpoints no documentados pueden limitar el uso. Para producción intensiva, usa la API oficial con key.
- **Cambios de Musixmatch:** si rotan la `clientKey` o el esquema de firma, `signUrl` fallará (`401 invalid_signature`). La key se puede sobrescribir con la opción `clientKey` del cliente.
- **Proxy:** usando la opción `proxy: true` en `MusicxmatchClient` o el flag `--proxy` del CLI. Envuelve la URL firmada con `wrapWithProxy` (`?url=`) para añadir `Access-Control-Allow-Origin: *`, sortear bloqueos de red y evitar re-encoding que rompa la firma. Nota: Fastly/CDN del proxy devuelve 503 intermitente por `hostname doesn't match against certificate` en algunos edge; si falla, vuelve a directo o usa un proxy propio.
- **Coincidencias de versión:** el matching usa ISRC o metadatos; no es infalible. Revisa `source.match` en el JSON.
- **Copyright:** en la API firmada el campo `lyrics_copyright` a veces contiene `Writer(s): ...`; en ese caso se usa para `writers` y `copyright` queda en `null`.

## Desarrollo

```bash
# Typecheck
pnpm --dir packages/musify-musicxmatch typecheck

# Compilar (emite dist/, solo verificación)
pnpm --dir packages/musify-musicxmatch build

# Test e2e + verificación de la firma contra node:crypto
pnpm --dir packages/musify-musicxmatch dev:test

# CLI en modo desarrollo
pnpm --dir packages/musify-musicxmatch dev USUM71700626
```

## Uso en React Native / Expo

El cliente usa únicamente APIs estándar disponibles en React Native (Hermes):

```typescript
import { MusicxmatchClient } from "musify-musicxmatch";

const client = new MusicxmatchClient({ timeoutMs: 20_000 });

// 1) Por ISRC (recomendado: match exacto)
const byIsrc = await client.findByIsrc("USUM71700626");
console.log(byIsrc.text);
console.log(byIsrc.writers);
console.log(byIsrc.match?.score); // 100

// 2) Por metadatos (usa ISRC si está presente; si no, búsqueda + scoring)
const result = await client.find({
  id: "528330441",
  title: "Believer",
  duration: 204,
  releaseDate: "2017-06-09",
  explicit: false,
  contributors: ["Imagine Dragons"],
  artist: { name: "Imagine Dragons" },
  album: { id: null, title: "Evolve", releaseDate: "2017-06-09" },
  isrc: "USUM71700626",
});

// 3) Búsqueda directa
const tracks = await client.search({
  title: "Believer",
  artist: "Imagine Dragons",
});

// 4) Letra por ID de Musixmatch
const lyrics = await client.getLyrics(361856721);
```

### Opciones del cliente

| Opción       | Default              | Descripción                              |
| ------------ | -------------------- | ---------------------------------------- |
| `timeoutMs`  | `20000`              | Timeout por petición.                    |
| `tokenTtlMs` | `540000`             | Reutilización del token de invitado.     |
| `userAgent`  | Chrome de escritorio | User-Agent de las peticiones.            |
| `clientKey`  | key embebida         | Solo si Musixmatch rota la clave.        |
| `fetch`      | `globalThis.fetch`   | Implementación de `fetch` personalizada. |

## Seguridad y uso responsable

- No se usa una API key oficial: se replica la firma del cliente web público.
- No se eluden pagos ni se usan credenciales de terceros.
- Respeta los términos de servicio de Musixmatch y los derechos de las letras.
- No abuses de los endpoints: cachea resultados en tu app.

## Licencia

ISC.
