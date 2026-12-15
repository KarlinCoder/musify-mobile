# musify-lyricfind

Busca y localiza letras en **LyricFind** (`lyrics.lyricfind.com`) usando **ISRC** como clave principal.

- **Opción 3 (sin credenciales):** buscar por ISRC y leer metadatos, snippet (~153 caracteres), flags de disponibilidad (`viewable`, `has_lrc`, `instrumental`), URL pública y los IDs de otros proveedores (`rovi`, `gracenote`, `apple`, `deezer`, `spotify`) **no requieren ninguna credencial**.
- La letra completa (`getLyrics`) **sí** requiere credenciales: una `token` de cookie (`Authorization: Bearer`) o la pareja oficial `apiKey` + `displayKey`. Sin ellas, `getLyrics` lanza `AuthRequiredError` indicando exactamente qué falta. La arquitectura ya deja los huecos para enchufarlas después.
- **Compatible con React Native / Expo**: solo `fetch` (inyectable), `URLSearchParams` y `AbortController`; sin builtins de Node en la ruta de la librería. La CLI sí usa Node (solo su entrada).
- Resolución de ISRC sin tocar Deezer SDK: el resolver por defecto usa `fetch` contra la API pública de Deezer (proxy-aware), o bien pasas tus propios metadatos / resolver.
- TypeScript estricto.

> Uso educativo. Respeta los términos de servicio de LyricFind y la licencia de las letras.

## Requisitos

- Node.js 20 o superior (probado con Node 22+).
- pnpm gestionado por el workspace de `musify-mobile` (ejecuta los comandos desde la raíz del monorepo).

## Instalación

```bash
cd "K:\Musify Project\musify-mobile"
pnpm install
```

El paquete vive en `packages/musify-lyricfind`. Su única dependencia de producción es `shared` (workspace): `wrapWithProxy`, `USER_AGENT`, `DEFAULT_LANG` y `createLogger`.

## CLI

Desde la raíz del monorepo:

```bash
pnpm --dir packages/musify-lyricfind dev <isrc> [opciones]
```

Resuelve el ISRC (Deezer pública por defecto), busca en LyricFind y muestra la mejor coincidencia con flags de disponibilidad, snippet y URL pública. No se necesitan credenciales.

### Opciones

| Opción             | Descripción                                                                              |
| ------------------ | ---------------------------------------------------------------------------------------- |
| `--proxy`          | Enruta las peticiones por el proxy de Musify (`wrapRequests`).                            |
| `--json`           | Imprime el `LyricFindResult` completo en JSON.                                            |
| `--all [n]`        | Muestra hasta `n` coincidencias (por defecto solo la mejor).                              |
| `--title <t>`      | Aporta metadatos para saltarse el resolver de Deezer.                                     |
| `--artist <a>`     | Con `--title`, evita la llamada a Deezer (usa esos metadatos directamente).               |
| `--territory <us>` | Parámetro `territory` de LyricFind (default `US`).                                        |

### Ejemplos

```bash
# Mejor coincidencia por ISRC (resolución vía Deezer pública)
pnpm --dir packages/musify-lyricfind dev USUM71700626

# Hasta 3 coincidencias
pnpm --dir packages/musify-lyricfind dev USUM71700626 --all 3

# Salto el resolver de Deezer aportando metadatos
pnpm --dir packages/musify-lyricfind dev USUM71700626 \
  --title "Believer" --artist "Imagine Dragons"

# JSON completo + proxy de Musify
pnpm --dir packages/musify-lyricfind dev USUM71700626 --json --proxy
```

Ejemplo de salida humana (Believer — Imagine Dragons):

```text
ISRC: USUM71700626
Metadatos: Imagine Dragons — Believer
Coincidencia exacta por ISRC: sí

Mejor coincidencia [isrc]
  Imagine Dragons — Believer
  viewable: sí   lrc: sí   dur: 3:23
  deezer: 145501230
  url: https://lyrics.lyricfind.com/lyrics/imagine-dragons-believer
  snippet: First things first I'ma say all the words inside my head I'm fired up
          and tired of the way that things have been, oh-ooh ...

Nota: la letra completa requiere credenciales (token / apiKey+displayKey).
```

## Códigos de salida

| Código | Significado                                                                |
| ------ | -------------------------------------------------------------------------- |
| `0`    | Éxito.                                                                     |
| `2`    | Error de uso o configuración (ISRC inválido, opción desconocida).         |
| `4`    | No se resolvió el ISRC a metadatos ni no hay coincidencias (`NoMatchError`). |
| `5`    | Red/API o falta de credenciales (`AuthRequiredError`, `HTTP_*`, `NETWORK`). |
| `1`    | Error inesperado.                                                          |

## Cómo funciona

1. **Resolución del ISRC.** El endpoint público `/search` de LyricFind **no filtra por ISRC**, así que primero se resuelve el ISRC a título/artista:
   - Por defecto: API pública de Deezer (`/track/isrc:<ISRC>`) vía `fetch` (con proxy si `proxy.wrapRequests`).
   - O el llamador pasa `overrides.metadata` (ej. un `TrackMetadata` que ya tienes de Deezer) o inyecta `isrcResolver`.
   - Si no hay nada, lanza `NoMatchError`.
2. **Búsqueda.** `artist + title` contra `https://lyrics.lyricfind.com/api/v1/search` (`reqtype=default`, `searchtype=track`, `all=<q>`, `output=json`, `useragent=<UA>`). 3 intentos con backoff ante `408/425/429/5xx`.
3. **Matching por ISRC.** Cada fila devuelve `isrcs[]`; si contiene el ISRC consultado (normalizado a mayúsculas) es coincidencia `[isrc]` (la más fuerte). Si no, se puntúa por similitud de título/artista/duración (fuzzy) y se ordena por `viewable`/`has_lrc`/duración como desempate.
4. **Resultado.** `LyricFindResult` con `metadata` resuelta, `tracks` ordenadas, `best`, `url` pública y `matchedByIsrc`.

### Proxy y el truco de `search`

El proxy de Musify **rechaza cualquier URL destino cuyo path contenga `search`** (`PROXY_UNREACHABLE`). Por eso, cuando `proxy.wrapRequests` está activo, la URL de búsqueda se reescribe de `/api/v1/search` a `/api/v1/%73earch` **antes** de pasarla por `wrapWithProxy` (Deezer/LyricFind decodifican `%73` → `s` y enrutan normal). La URL del resolver por defecto (`/track/isrc:<ISRC>`) ya no contiene "search", así que no necesita reescritura.

## Uso en React Native / Expo

El cliente usa únicamente APIs disponibles en React Native (Hermes):

```typescript
import { createLyricFindClient, type LyricFindClientOptions } from "musify-lyricfind";

// En Expo puedes inyectar el fetch de RN o usar el global:
const client = createLyricFindClient({ timeoutMs: 20_000 });

// 1) Búsqueda por ISRC (recomendado: match exacto) — sin credenciales
const result = await client.findByIsrc("USUM71700626");
console.log(result.best?.title);            // "Believer"
console.log(result.best?.viewable);         // true
console.log(result.best?.snippet);          // ~153 chars
console.log(result.url);                    // https://lyrics.lyricfind.com/lyrics/imagine-dragons-believer
console.log(result.matchedByIsrc);          // true

// 2) Pasa tus metadatos para evitar el salto a Deezer
const result2 = await client.findByIsrc("USUM71700626", {
  metadata: {
    id: "145501230",
    title: "Believer",
    duration: 203,
    releaseDate: null,
    explicit: false,
    contributors: ["Imagine Dragons"],
    artist: { name: "Imagine Dragons" },
    album: { id: null, title: "Evolve", releaseDate: null },
    isrc: "USUM71700626",
  },
});

// 3) Búsqueda libre (sin ISRC)
const rows = await client.search("Imagine Dragons Believer");

// 4) Letra completa (requiere credenciales; hoy lanza AuthRequiredError)
try {
  const lyrics = await client.getLyrics(result.best!, {});
} catch (error) {
  console.log(error); // AuthRequiredError con `requires: [...]`
}
```

### Opciones del cliente

| Opción         | Default              | Descripción                                                                     |
| -------------- | -------------------- | ------------------------------------------------------------------------------- |
| `timeoutMs`    | `60000`              | Timeout por petición (`0` = ninguno).                                            |
| `territory`    | `US`                 | Parámetro `territory` de LyricFind.                                              |
| `lang`         | `en`                 | Cabecera `Accept-Language`.                                                     |
| `useragent`    | UA de escritorio     | Parámetro `useragent` de LyricFind.                                              |
| `proxy`        | —                    | Opciones de proxy de `shared` (`{ wrapRequests, extraProxy? }`).                 |
| `isrcResolver` | Deezer pública       | Resolver ISRC → `TrackMetadata` propio.                                         |
| `fetch`        | `globalThis.fetch`   | Implementación de `fetch` personalizada (ej. la de RN).                        |
| `showLogs`     | `false`              | Logs del `shared` `createLogger`.                                                |
| `token`        | —                    | Cookie `token` para `getLyrics` vía `Authorization: Bearer`.                    |
| `apiKey`       | —                    | Key oficial de LyricFind (`lyric.do`).                                           |
| `displayKey`   | —                    | Display key oficial de LyricFind (`lyric.do`).                                   |

### Errores

| Error              | Cuándo                                                                                     |
| ------------------ | ----------------------------------------------------------------------------------------- |
| `UsageError`       | ISRC inválido, query vacía, target sin `lfid`.                                             |
| `NoMatchError`     | El ISRC no resolvió a metadatos o la búsqueda no devolvió filas.                           |
| `NetworkError`     | Fallo de red / HTTP no reintentable / respuesta no JSON.                                  |
| `AuthRequiredError`| `getLyrics` sin credenciales, o credenciales inválidas (HTTP 401/403, `NOT AUTHORIZED`).  |
| `ConfigError`      | Configuración inválida del cliente.                                                        |

## Limitaciones

- **Letra completa:** la opción 3 **no** incluye credenciales; `getLyrics` lanza `AuthRequiredError` hasta que enchufues `token` o `apiKey + displayKey`. La arquitectura ya lo deja listo (ver `getLyrics` y las opciones del cliente).
- **Sin filtro por ISRC en el API público:** LyricFind `/search` no acepta ISRC; por eso hay que resolver a título/artista primero y luego cazar la fila por `isrcs[]`.
- **Falsos positivos fuzzy:** si el ISRC no está en `isrcs[]` de la mejor fila, la coincidencia es fuzzy (`match.kind === "fuzzy"`) y la puntuación es orientativa. Revisa `match` y `matchedByIsrc`.
- **Snippet, no letra:** el `snippet` es una vista previa (~153 caracteres) del endpoint público. No es la letra completa.
- **Rate limits / cambios del API:** los endpoints no documentados pueden limitar el uso o cambiar el esquema. Si `search` devuelve un shape distinto, normalízalo en `normalizeTrack`.
- **Proxy:** el proxy de Musify rechaza paths con `search`; por eso el reescritura `%73earch` solo aplica cuando `proxy.wrapRequests` está activo.

## Desarrollo

```bash
# Typecheck
pnpm --dir packages/musify-lyricfind typecheck

# Compilar (emite dist/, solo verificación)
pnpm --dir packages/musify-lyricfind build

# CLI en modo desarrollo
pnpm --dir packages/musify-lyricfind dev USUM71700626

# Sonda rápida contra la API pública
pnpm --dir packages/musify-lyricfind dev:test
```

## Seguridad y uso responsable

- No se usan credenciales de terceros.
- La opción 3 solo consume el endpoint público y metadatos; no elude pagos.
- Respeta los términos de servicio de LyricFind y los derechos de las letras.
- No abuses de los endpoints: cachea resultados en tu app.

## Licencia

ISC.
