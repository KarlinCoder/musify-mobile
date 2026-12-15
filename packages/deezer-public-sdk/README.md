# deezer-public-sdk

Cliente tipado para la API pública de Deezer (`api.deezer.com`) sin necesidad de autenticación. Ideal para búsquedas, charts, géneros, artistas y playlists públicas.

## Características

- Sin autenticación requerida
- Tipado completo con TypeScript
- Paginación automática con `getNext()`
- Proxy opcional para evitar bloqueos
- API plana y sencilla

## Instalación

```bash
pnpm add deezer-public-sdk
```

## Uso

```typescript
import { createDeezerPublicClient } from "deezer-public-sdk";

const client = createDeezerPublicClient({
  proxy: "http://user:pass@host:port" // opcional
});

// Obtener un track
const track = await client.getTrack("123456");

// Buscar
const results = await client.searchTracks("Imagine Dragons");

// Obtener charts
const charts = await client.getChart();

// Paginación
const firstPage = await client.searchArtists("Taylor Swift");
const secondPage = await client.getNext(firstPage);
```

## API

### `createDeezerPublicClient(options?: { proxy?: string })`

Crea una instancia del cliente.

### Métodos principales

- `getTrack(id: string)`
- `getAlbum(id: string)`
- `getArtist(id: string)`
- `getPlaylist(id: string)`
- `getChart()`
- `getGenres()`
- `getGenre(id: string)`
- `getArtistPlaylists(artistId: string)`
- `searchTracks(query: string)`
- `searchAlbums(query: string)`
- `searchArtists(query: string)`
- `searchPlaylists(query: string)`
- `search(query: string)` - búsqueda global

### Paginación

Los métodos de búsqueda devuelven objetos con `data` y `next`. Usa `client.getNext(page)` para obtener la siguiente página.

## Licencia

GPL-3.0-or-later