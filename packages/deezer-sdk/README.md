# deezer-sdk

Cliente no oficial de la API GraphQL de Deezer (`pipe.deezer.com`). Proporciona acceso tipado a consultas y mutaciones GraphQL para tracks, álbumes, artistas, playlists, podcasts, favoritos, charts, recomendaciones y más.

## Características

- Tipado completo generado automáticamente desde el esquema GraphQL
- Clientes autenticados (requiere ARL) y públicos
- Más de 50 consultas y mutaciones predefinidas
- Fragmentos reutilizables para datos complejos
- Regeneración de tipos con `pnpm codegen`
- Proxy opcional para evitar bloqueos

## Instalación

```bash
pnpm add deezer-sdk
```

## Uso

### Cliente autenticado (requiere ARL)

```typescript
import { createDeezerAuthClient } from "deezer-sdk";

const client = createDeezerAuthClient({
  arl: "TU_ARL",
  proxy: "http://user:pass@host:port" // opcional
});

// Obtener un track
const track = await client.getTrack("123456");

// Buscar
const results = await client.search("Imagine Dragons", { type: "TRACK" });

// Obtener favoritos
const favTracks = await client.getFavoriteTracks({ limit: 50 });

// Obtener charts
const charts = await client.getCharts();
```

### Cliente público (sin autenticación)

```typescript
import { createDeezerClient } from "deezer-sdk";

const client = createDeezerClient({
  proxy: "http://user:pass@host:port" // opcional
});

// Solo consultas que no requieren autenticación
const track = await client.getTrack("123456");
const charts = await client.getCharts();
```

## API

### `createDeezerAuthClient(options: DeezerAuthClientOptions)`

Crea un cliente con autenticación ARL.

**Opciones:**
- `arl`: Token ARL de Deezer
- `proxy`: URL del proxy opcional
- `showLogs`: Mostrar logs de depuración

### `createDeezerClient(options: DeezerClientOptions)`

Crea un cliente público (sin autenticación).

### Métodos principales (cliente autenticado)

**Tracks:**
- `getTrack(id: string)`
- `getTrackMix(trackId: string)`
- `getSmartTracklist(trackId: string)`

**Álbumes:**
- `getAlbum(id: string)`

**Artistas:**
- `getArtist(id: string)`
- `getArtistMix(artistId: string)`
- `getSimilarArtists(artistId: string)`

**Playlists:**
- `getPlaylist(id: string)`
- `getUserPlaylists(userId: string)`

**Favoritos:**
- `getFavoriteTracks(options)`
- `getFavoriteAlbums(options)`
- `getFavoriteArtists(options)`
- `getFavoritePlaylists(options)`
- `getFavoritePodcasts(options)`
- `getFavoriteAudiobooks(options)`

**Charts y recomendaciones:**
- `getCharts()`
- `getRecommendations()`
- `getMadeForMe()`
- `getUserCharts(userId: string)`

**Búsqueda:**
- `search(query: string, options)`
- `searchFlows(query: string)`

**Podcasts:**
- `getPodcast(id: string)`
- `getPodcastEpisode(id: string)`
- `getPodcastEpisodesByIds(ids: string[])`
- `getPodcastEpisodeBookmarks(podcastId: string)`

**Flujo (Flow):**
- `getFlow()`
- `getFlowConfigs()`
- `getFlowBatch()`
- `getFlowConfigTracks(configId: string)`

**Music Together:**
- `getMusicTogetherGroups()`
- `getMusicTogetherGroup(id: string)`
- `getMusicTogetherAffinity(userId: string)`

**Otros:**
- `getMe()` - Usuario actual
- `getRecentlyPlayed()`
- `getPersonalTracks()`
- `getLivestream(id: string)`
- `getAudiobook(id: string)`
- `getAudiobookChapter(id: string)`

## Regeneración de tipos

```bash
pnpm --filter deezer-sdk codegen
```

Esto regenera los tipos TypeScript desde los archivos `.graphql` y el esquema.

## Licencia

GPL-3.0-or-later