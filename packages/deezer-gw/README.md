# deezer-gw

Cliente para la API privada de Deezer (`gw-light.php`) con autenticación por ARL y proxy opcional. Proporciona acceso a métodos internos de Deezer no disponibles en la API pública ni GraphQL.

## Características

- Autenticación mediante ARL
- Llamadas a métodos internos de Deezer (`deezer.getUserData`, `page.get`, etc.)
- Manejo automático de cookies y tokens de sesión
- Proxy opcional para evitar rate limits y bloqueos
- Tipado TypeScript para respuestas comunes

## Instalación

```bash
pnpm add deezer-gw
```

## Uso

```typescript
import { createDeezerGwClient } from "deezer-gw";

const client = createDeezerGwClient({
  arl: "TU_ARL",
  proxy: { wrapRequests: true }, // opcional
});

// Datos de la cuenta autenticada
const userData = await client.getUserData();

// Fichas básicas
const track = await client.getTrack("3135556");
const artist = await client.getArtist("13");
const album = await client.getAlbum("302127");
const radio = await client.getRadio("37151");

// Fichas completas (páginas de Deezer)
const artistPage = await client.pageArtist({ ART_ID: "13", NB_TOP: 10 });
const albumPage = await client.pageAlbum({ ALB_ID: "302127" });
const playlistPage = await client.pagePlaylist({ PLAYLIST_ID: "3155776842" });
const trackPage = await client.pageTrack({ SNG_ID: "3135556" });
const profile = await client.pageProfile({
  USER_ID: "6919263561",
  TAB: "playlists",
});
const show = await client.pageShow({ SHOW_ID: "1732862" });
const radioPage = await client.pageRadio({ ID: "132", TYPE: "genre" });
const smart = await client.pageSmartTracklist({
  SMARTTRACKLIST_ID: "inspired-by-1",
});

// Páginas CMS
const home = await client.pageGet({ PAGE: "home" });
const explore = await client.pageGet({ PAGE: "channels/explore" });
```

## API

### `createDeezerGwClient(options: { arl: string; proxy?: { wrapRequests?: boolean; extraProxy?: string } })`

Crea una instancia del cliente configurada con ARL y proxy opcional.

- `wrapRequests: true` enruta cada petición por `https://musify-proxy.api.karlincoder.com`.
- `extraProxy` se pasa como proxy de salida opcional al proxy de Musify.

### `client.call(method: string, params: object): Promise<any>`

Ejecuta cualquier método de gw-light.php. Es la vía para métodos sin helper tipado.

**Sobrecargas tipadas** (keyed por el nombre literal del método):

```typescript
// Datos de sesión
await client.call("deezer.getUserData", {});

// Fichas básicas
await client.call("song.getData", { SNG_ID: "3135556" });
await client.call("artist.getData", { ART_ID: "13" });
await client.call("album.getData", { ALB_ID: "302127" });
await client.call("radio.getData", { RADIO_ID: "37151" });

// Páginas CMS
await client.call("page.get", {
  PAGE: "home",
  VERSION: "2.5",
  LANG: "es",
  SUPPORT: DEFAULT_PAGE_SUPPORT,
});

// Páginas completas (deezer.page*)
await client.call("deezer.pageArtist", {
  ART_ID: "13",
  NB_TOP: 10,
  LANG: "es",
});
await client.call("deezer.pageAlbum", { ALB_ID: "302127", LANG: "es" });
await client.call("deezer.pagePlaylist", {
  PLAYLIST_ID: "3155776842",
  NB: 50,
  LANG: "es",
});
await client.call("deezer.pageTrack", { SNG_ID: "3135556", LANG: "es" });
await client.call("deezer.pageProfile", {
  USER_ID: "6919263561",
  TAB: "playlists",
  LANG: "es",
});
await client.call("deezer.pageShow", { SHOW_ID: "1732862", NB: 20, LANG: "es" });
await client.call("deezer.pageRadio", { ID: "132", TYPE: "genre", LANG: "es" });
await client.call("deezer.pageSmartTracklist", {
  SMARTTRACKLIST_ID: "inspired-by-1",
  LANG: "es",
});

// Fallback genérico (cualquier otro método)
await client.call<MiTipo>("otro.metodo", { ... });
```

Cada sobrecarga devuelve el tipo correspondiente (`GwUserData`, `GwTrack`, `GwArtist`, `GwAlbum`, `GwRadioDetails`, `GwPageGetResult`, `GwPageArtistResult`, `GwPageAlbumResult`, `GwPagePlaylistResult`, `GwPageTrackResult`, `GwPageProfileResult`, `GwPageShowResult`, `GwPageRadioResult`, `GwPageSmartTracklistResult`).

El fallthrough `call<T>(method: string, ...)` permite llamar métodos no tipados pasando el tipo genérico explícito.

### Helpers tipados

| Helper                      | Método gw-light             | Parámetros                                             |
| --------------------------- | --------------------------- | ------------------------------------------------------ |
| `getUserData()`             | `deezer.getUserData`        | —                                                      |
| `getTrack(sngId)`           | `song.getData`              | `SNG_ID`                                               |
| `getArtist(artId)`          | `artist.getData`            | `ART_ID`                                               |
| `getAlbum(albId)`           | `album.getData`             | `ALB_ID`                                               |
| `getRadio(radioId)`         | `radio.getData`             | `RADIO_ID`                                             |
| `pageGet(input)`            | `page.get`                  | `PAGE`, `VERSION`, `LANG`, `SUPPORT`, `OPTIONS`        |
| `pageArtist(input)`         | `deezer.pageArtist`         | `ART_ID`, `NB_TOP`, `NB_ALBUMS`, `LANG`                |
| `pageAlbum(input)`          | `deezer.pageAlbum`          | `ALB_ID`, `LANG`                                       |
| `pagePlaylist(input)`       | `deezer.pagePlaylist`       | `PLAYLIST_ID`, `NB`, `START`, `LANG`                   |
| `pageTrack(input)`          | `deezer.pageTrack`          | `SNG_ID`, `LANG`                                       |
| `pageProfile(input)`        | `deezer.pageProfile`        | `USER_ID`, `TAB`, `LANG`                               |
| `pageShow(input)`           | `deezer.pageShow`           | `SHOW_ID`, `NB`, `START`, `LANG`                       |
| `pageRadio(input)`          | `deezer.pageRadio`          | `ID`, `TYPE`, `LANG`                                   |
| `pageSmartTracklist(input)` | `deezer.pageSmartTracklist` | `SMARTTRACKLIST_ID`, `ID`, `METHOD`, `USER_ID`, `LANG` |

## Guía de decisión: ¿Qué método o página usar?

Esta tabla mapea casos de uso comunes al método o página correcta en `gw-light.php`.

| Quieres obtener...                                                                           | Usa                                                                       | Tipo                                 | Ejemplo                                                            |
| -------------------------------------------------------------------------------------------- | ------------------------------------------------------------------------- | ------------------------------------ | ------------------------------------------------------------------ |
| **Datos básicos**                                                                            |                                                                           |                                      |                                                                    |
| Ficha de una canción (metadatos, artistas, álbum, duración, tokens)                          | `client.getTrack(sngId)`                                                  | `call` → `song.getData`              | `getTrack("3135556")`                                              |
| Ficha de un artista (nombre, picture, fans, bio)                                             | `client.getArtist(artId)`                                                 | `call` → `artist.getData`            | `getArtist("13")`                                                  |
| Ficha de un álbum (título, artista, nº de tracks, fecha)                                     | `client.getAlbum(albId)`                                                  | `call` → `album.getData`             | `getAlbum("302127")`                                               |
| Metadatos de una radio (título, picture, categorías)                                         | `client.getRadio(radioId)`                                                | `call` → `radio.getData`             | `getRadio("37151")`                                                |
| Datos de la sesión actual (usuario, país, token, settings)                                   | `client.getUserData()`                                                    | `call` → `deezer.getUserData`        | `getUserData()`                                                    |
| **Páginas completas (con secciones anidadas)**                                               |                                                                           |                                      |                                                                    |
| Artista completo: top tracks, álbumes, playlists relacionadas, biografía, artistas similares | `client.pageArtist({ ART_ID, NB_TOP, NB_ALBUMS })`                        | `call` → `deezer.pageArtist`         | `pageArtist({ ART_ID: "13", NB_TOP: 10 })`                         |
| Álbum completo: tracks, otros álbumes del artista, artistas relacionados, comentarios        | `client.pageAlbum({ ALB_ID })`                                            | `call` → `deezer.pageAlbum`          | `pageAlbum({ ALB_ID: "302127" })`                                  |
| Playlist completa: metadatos, tracks (paginados), comentarios                                | `client.pagePlaylist({ PLAYLIST_ID, NB, START })`                         | `call` → `deezer.pagePlaylist`       | `pagePlaylist({ PLAYLIST_ID: "3155776842", NB: 50 })`              |
| Canción completa: datos + otras versiones (mismo ISRC) + álbumes relacionados                | `client.pageTrack({ SNG_ID })`                                            | `call` → `deezer.pageTrack`          | `pageTrack({ SNG_ID: "3135556" })`                                 |
| Perfil de usuario + una pestaña (playlists, favoritos, historial, etc.)                      | `client.pageProfile({ USER_ID, TAB })`                                    | `call` → `deezer.pageProfile`        | `pageProfile({ USER_ID: "6919263561", TAB: "playlists" })`         |
| Podcast/Show: metadatos + episodios paginados                                                | `client.pageShow({ SHOW_ID, NB, START })`                                 | `call` → `deezer.pageShow`           | `pageShow({ SHOW_ID: "1732862", NB: 20 })`                         |
| Radio de género o artista: metadatos + tracks                                                | `client.pageRadio({ ID, TYPE: "genre" \| "artist" })`                     | `call` → `deezer.pageRadio`          | `pageRadio({ ID: "132", TYPE: "genre" })`                          |
| SmartTracklist (recomendaciones generadas por Deezer)                                        | `client.pageSmartTracklist({ SMARTTRACKLIST_ID })`                        | `call` → `deezer.pageSmartTracklist` | `pageSmartTracklist({ SMARTTRACKLIST_ID: "new-releases" })`        |
| **Páginas CMS (home, explorar, charts, canales)**                                            |                                                                           |                                      |                                                                    |
| Home personalizado (autenticado) o genérico (invitado)                                       | `client.pageGet({ PAGE: "home" })`                                        | `page.get`                           | `pageGet({ PAGE: "home" })`                                        |
| Explorar (géneros, moods, charts, novedades)                                                 | `client.pageGet({ PAGE: "channels/explore" })`                            | `page.get`                           | `pageGet({ PAGE: "channels/explore" })`                            |
| Pestaña Explorar filtrada por género/mood                                                    | `client.pageGet({ PAGE: "channels/explore/explore-tab", GENRE_ID: 132 })` | `page.get`                           | `pageGet({ PAGE: "channels/explore/explore-tab", GENRE_ID: 132 })` |
| Charts (playlists Top Worldwide, Top por país, Top Women, Trending)                          | `client.pageGet({ PAGE: "channels/charts" })`                             | `page.get`                           | `pageGet({ PAGE: "channels/charts" })`                             |
| Nuevos lanzamientos (global o por género)                                                    | `client.pageGet({ PAGE: "channels/new" })`                                | `page.get`                           | `pageGet({ PAGE: "channels/new" })`                                |
| Podcasts destacados                                                                          | `client.pageGet({ PAGE: "channels/podcasts" })`                           | `page.get`                           | `pageGet({ PAGE: "channels/podcasts" })`                           |
| Canal específico (rock, acoustic, pop, r&b, etc.)                                            | `client.pageGet({ PAGE: "channels/rock" })`                               | `page.get`                           | `pageGet({ PAGE: "channels/acoustic" })`                           |
| **Búsquedas y datos que NO están en gw-light**                                               |                                                                           |                                      |                                                                    |
| Buscar tracks, artistas, álbumes, playlists                                                  | `deezer-sdk` (GraphQL) o API pública                                      | —                                    | `createDeezerClient().search("Daft Punk")`                         |
| Flow personalizado, configuraciones de Flow                                                  | `deezer-sdk` (GraphQL)                                                    | —                                    | `getFlow()`, `getFlowConfigs()`                                    |
| Chart global unificado (tracks + albums + artists + playlists)                               | `deezer-sdk` (GraphQL)                                                    | —                                    | `getChart({ chartId: "0" })`                                       |
| Géneros, moods, países, config completa                                                      | `deezer-sdk` (GraphQL) o `page.get` channels                              | —                                    | `getGenres()` o `pageGet({ PAGE: "channels/explore" })`            |
| Playlists/favoritos/historial de OTRO usuario (no el autenticado)                            | `deezer.pageProfile` con su `USER_ID`                                     | `call`                               | `pageProfile({ USER_ID: "123", TAB: "playlists" })`                |
| Streaming / URLs de audio (MP3, FLAC)                                                        | No en gw-light; usa `TRACK_TOKEN` + `media.deezer.com`                    | —                                    | Ver `deezer-downloader`                                            |

### Pestañas de `pageProfile` (`TAB`)

| `TAB`            | Qué devuelve en `TAB`                                                                                                          |
| ---------------- | ------------------------------------------------------------------------------------------------------------------------------ |
| `home` (default) | `top_track`, `top_album`, `top_artist`, `playlists`, `albums`, `artists`, `shows`, `followers`, `following`, `recently_played` |
| `playlists`      | `playlists`, `playlists_suggest`, `top_playlists`                                                                              |
| `albums`         | `albums`, `albums_suggest`, `top_albums`                                                                                       |
| `artists`        | `artists` (favoritos)                                                                                                          |
| `loved`          | `loved` (tracks favoritos)                                                                                                     |
| `history`        | `history` (recientemente escuchados)                                                                                           |
| `followers`      | `followers`                                                                                                                    |
| `podcasts`       | `shows`, `shows_suggest`                                                                                                       |

### Tipos de `pageRadio` (`TYPE`)

| `TYPE`   | `ID` equivale a             | Ejemplo                                 |
| -------- | --------------------------- | --------------------------------------- |
| `genre`  | `GENRE_ID` (ej. 132 = Rock) | `pageRadio({ ID: 132, TYPE: "genre" })` |
| `artist` | `ART_ID` (ej. 13 = Eminem)  | `pageRadio({ ID: 13, TYPE: "artist" })` |

> **Nota**: `TYPE: "radio"`, `"track"`, `"song"`, `"playlist"` dan error `Invalid type given`.

---

## Métodos verificados

> Verificado el 2026-11-22 contra `gw-light.php` con una cuenta gratuita (país US) y una sesión invitado.

Probados contra `gw-light.php` con una sesión autenticada (ARL) y una sesión invitado (ARL inválido, `userId: 0`). Todos los métodos de la tabla funcionaron en ambas sesiones, salvo donde se indique.

### Métodos `call` que funcionan

| Método                      | Parámetros                                      | Notas                                                                                                                                                                    |
| --------------------------- | ----------------------------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------ |
| `deezer.getUserData`        | —                                               | Con ARL válido devuelve `USER.USER_ID`; con ARL inválido responde como invitado (`USER_ID: 0`).                                                                          |
| `song.getData`              | `SNG_ID`                                        | Ficha básica de la canción.                                                                                                                                              |
| `song.getLyrics`            | `SNG_ID`                                        | El método existe, pero en las pruebas (cuenta/país US) siempre respondió `No lyrics id for <id> and country US`, incluso con tracks conocidos. No se usa en los helpers. |
| `artist.getData`            | `ART_ID`                                        | Ficha básica del artista.                                                                                                                                                |
| `album.getData`             | `ALB_ID`                                        | Ficha básica del álbum.                                                                                                                                                  |
| `radio.getData`             | `RADIO_ID`                                      | Metadatos de la radio (no sus canciones).                                                                                                                                |
| `deezer.pageArtist`         | `ART_ID`, `NB_TOP`, `NB_ALBUMS`, `LANG`         | Top de canciones, álbumes, playlists y artistas relacionados.                                                                                                            |
| `deezer.pageAlbum`          | `ALB_ID`, `LANG`                                | Canciones, otros álbumes y artistas relacionados.                                                                                                                        |
| `deezer.pagePlaylist`       | `PLAYLIST_ID`, `NB`, `START`, `LANG`            | Metadatos, canciones y comentarios.                                                                                                                                      |
| `deezer.pageTrack`          | `SNG_ID`, `LANG`                                | `DATA`, `ISRC` (otras versiones) y `RELATED_ALBUMS`.                                                                                                                     |
| `deezer.pageProfile`        | `USER_ID`, `TAB`, `LANG`                        | Perfil y una pestaña: `home`, `playlists`, `albums`, `artists`, `loved`, `history`, `followers`, `podcasts`.                                                             |
| `deezer.pageShow`           | `SHOW_ID`, `LANG`                               | `DATA`, `FAVORITE_STATUS` y `EPISODES`.                                                                                                                                  |
| `deezer.pageRadio`          | `ID`, `TYPE`, `LANG`                            | `TYPE`: `genre` (ID = `GENRE_ID`) o `artist` (ID = `ART_ID`).                                                                                                            |
| `deezer.pageSmartTracklist` | `SMARTTRACKLIST_ID`, `LANG`                     | IDs vistos en home: `inspired-by-1`…`inspired-by-5` (funcionan); `new-releases` responde `Not enough raw data available`.                                                                                                                 |
| `page.get`                  | `PAGE`, `VERSION`, `LANG`, `SUPPORT`, `OPTIONS` | Ver formatos de `PAGE` abajo.                                                                                                                                            |

### Formatos de `PAGE` que funcionan en `page.get`

| `PAGE`                         | Contenido                                                    |
| ------------------------------ | ------------------------------------------------------------ |
| `home`                         | Home del usuario (autenticado) o invitado.                   |
| `channels/explore`             | Explorar.                                                    |
| `channels/explore/explore-tab` | Pestaña Explorar (acepta `GENRE_ID`, `MOOD_ID`).             |
| `channels/charts`              | Charts (playlists de tops por país).                         |
| `channels/new`                 | Novedades.                                                   |
| `channels/podcasts`            | Podcasts.                                                    |
| `channels/<slug>`              | Canal por slug, p. ej. `channels/rock`, `channels/acoustic`. |

`page.get` **no** acepta páginas de tipo `artist`, `album`, `playlist`, `track`, `search`, `profile`, `show`, `radio` ni `smarttracklist`: para eso están los métodos `deezer.page*` de la tabla anterior.

### `deezer.pageProfile`: pestañas verificadas

`home`, `playlists`, `albums`, `artists`, `loved`, `history`, `followers`, `podcasts`.

Ejemplo: `TAB: "playlists"` devuelve `TAB.playlists`, `TAB.playlists_suggest` y `TAB.top_playlists`.

### `deezer.pageRadio`: tipos verificados

- `TYPE: "genre"` → `ID` es el `GENRE_ID` (p. ej. `132`).
- `TYPE: "artist"` → `ID` es el `ART_ID` (p. ej. `13`).

`TYPE: "radio"`, `"track"`, `"song"` y `"playlist"` responden `Invalid type given`.

## Métodos que NO existen en gw-light

Estos nombres son lógicos pero **no** están disponibles en `gw-light.php` (responden `Undefined or invalid output`). Usa la API GraphQL (`pipe.deezer.com`, vía `deezer-sdk`) o la API pública:

| Método inexistente                                                                  | Alternativa                                                                           |
| ----------------------------------------------------------------------------------- | ------------------------------------------------------------------------------------- |
| `playlist.getData`                                                                  | `deezer.pagePlaylist`                                                                 |
| `user.getPlaylists`                                                                 | `deezer.pageProfile` con `TAB: "playlists"`                                           |
| `user.getFavorites`                                                                 | `deezer.pageProfile` con `TAB: "loved"` (tracks) / `TAB: "albums"` / `TAB: "artists"` |
| `user.getHistory`                                                                   | `deezer.pageProfile` con `TAB: "history"`                                             |
| `user.getSettings`                                                                  | `deezer.getUserData` (incluye `SETTING`)                                              |
| `chart.getData` / `chart.getTracks`                                                 | `page.get` con `PAGE: "channels/charts"` o `deezer.pagePlaylist` de un top            |
| `search.search` / `search`                                                          | API GraphQL (`deezer-sdk`) o API pública                                              |
| `deezer.getFlow` / `deezer.getFlowConfigs` / `deezer.getFlowBatch`                  | GraphQL (`deezer-sdk`: `getFlow`, `getFlowConfigs`, `getFlowBatch`)                   |
| `deezer.getSmartTracklist`                                                          | `deezer.pageSmartTracklist` (gw-light) o GraphQL (`deezer-sdk`)                       |
| `deezer.getGenres` / `deezer.getMoods` / `deezer.getCountries` / `deezer.getConfig` | `page.get` (`channels/*`) o GraphQL                                                   |
| `deezer.getUserRights`                                                              | No disponible; usa `deezer.getUserData` (`OPTIONS`)                                   |
| `song.getLinks`                                                                     | No disponible; el streaming se resuelve con `TRACK_TOKEN` + `media.deezer.com`        |
| `artist.getTopTracks` / `artist.getAlbums` / `artist.getRelated`                    | `deezer.pageArtist`                                                                   |
| `album.getTracks`                                                                   | `deezer.pageAlbum` → `SONGS`                                                          |
| `playlist.getTracks`                                                                | `deezer.pagePlaylist` → `SONGS` (con `NB`/`START`)                                    |
| `channel.getData`                                                                   | `page.get` con `PAGE: "channels/<slug>"`                                              |

## Notas

- `page.get` exige `SUPPORT` (mapa de layouts → tipos de item). El cliente usa `DEFAULT_PAGE_SUPPORT` por defecto; sin él Deezer responde `Page "..." without content`.
- `deezer.pageArtist`, `deezer.pageAlbum` y `deezer.pagePlaylist` son la vía para datos anidados (top de canciones, álbumes, relacionados); no existen `artist.getTopTracks` ni similares.
- Un ARL inválido no rompe el cliente: Deezer responde como invitado (`userId: 0`) y los métodos públicos siguen funcionando. Los datos privados (favoritos, historial, playlists propias) solo aparecen con una sesión válida.

### Proxy

Con `proxy: { wrapRequests: true }` todas las peticiones pasan por el proxy de Musify. `extraProxy` permite encadenar un proxy de salida adicional (opcional).

## Licencia

GPL-3.0-or-later
