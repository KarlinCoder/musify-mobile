# deezer-downloader

Descarga y descifra pistas de audio de Deezer por ID. Usa **deezer-graphql** para autenticación y metadata GraphQL, y **deemix** para descifrado Blowfish.

## Características

- Descarga pistas por ID usando ARL autenticado
- Descifrado Blowfish nativo (estilo deemix)
- **Formato forzado: MP3_128** (para compatibilidad universal)
- Proxy automático vía `shared/wrapWithProxy` para evitar GEO blocks
- Progreso de descarga/descifrado con callbacks granulares
- Guardado en sistema de archivos (Expo FileSystem / MediaLibrary)
- Compatible con **Hermes JS** (React Native / Expo)

## Instalación

```bash
pnpm add deezer-downloader
```

## Uso

```typescript
import { downloadTrack } from "deezer-downloader";

const result = await downloadTrack("123456789", {
  arl: "TU_ARL_AQUI",
  useProxy: true,           // default: true (evita GEO blocks)
  onProgress: (progress) => {
    if (progress.phase === "downloading") {
      console.log(`⬇️ ${progress.percent?.toFixed(1)}%`);
    } else if (progress.phase === "decrypting") {
      console.log(`🔓 ${progress.progress?.toFixed(1)}%`);
    }
  },
});

console.log("Archivo guardado en:", result.filePath);
// { id, title, artist, filePath }
```

### Descarga múltiple

```typescript
import { downloadTracks } from "deezer-downloader";

const results = await downloadTracks(["123", "456", "789"], {
  arl: "TU_ARL",
  useProxy: true,
  onProgress: (p) => console.log(p),
});
```

## API

### `downloadTrack(trackId: string | number, options: DownloadOptions): Promise<DownloadResult>`

**Opciones:**
- `arl`: **Requerido**. ARL de autenticación de Deezer (obtener con `deezer-arl` o `deezer-graphql`)
- `useProxy`: `boolean` (default: `true`). Si `true`, usa el proxy de Musify para evitar GEO blocks. Si `false`, conexiones directas a Deezer.
- `onProgress`: Callback con `{ phase, percent, progress, downloaded, total }`
- `signal`: `AbortSignal` para cancelar

**Retorna:**
- `id`: ID del track
- `title`: Título
- `artist`: Artista
- `filePath`: URI final en MediaStore (`file:///storage/.../Music/musify/...`)

### `downloadTracks(trackIds, options): Promise<DownloadResult[]>`

Descarga múltiples tracks en secuencia.

## Flujo interno

1. **Auth**: `deezer-graphql` convierte ARL → JWT → obtiene `license_token` via `getUserData(input:3)`
2. **Metadata**: GraphQL query `song(id)` para `SNG_ID`, `TRACK_TOKEN`, `FILESIZE_MP3_128`, etc.
3. **Stream**: `media.deezer.com/v1/get_url` con `license_token` + `track_token` → **fuerza MP3_128**
4. **CDN**: Probe paralelo a todas las CDNs (orden inverso), selecciona la más rápida
5. **Download**: `expo-file-system` download task con progreso
6. **Decrypt**: Blowfish CBC (deemix) stripe-by-stripe con progreso granular 75→100%
7. **Publish**: `expo-media-library` guarda en `Music/musify` público

## Requisitos

- Un ARL válido de Deezer
- Permisos de almacenamiento en dispositivo móvil (Expo MediaLibrary)
- Expo SDK 57+ (para `expo-file-system`, `expo-media-library`, `expo-crypto`)

## Licencia

GPL-3.0-or-later