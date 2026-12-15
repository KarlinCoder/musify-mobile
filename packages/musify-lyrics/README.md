# musify-lyrics

CLI en Node.js para obtener la letra de un track de Deezer usando **LRCLIB como única fuente de letras**.
Los metadatos del track (título, artista, álbum, duración) se consultan siempre en Deezer; la letra se busca exclusivamente en LRCLIB.

- Sin dependencias externas de producción.
- Salida en texto plano, JSON o LRC sincronizado.
- Deezer solo para metadatos: autenticación contra `auth.deezer.com` y GraphQL contra `pipe.deezer.com`.
- LRCLIB como proveedor único de letras (búsqueda por metadatos + fallback a búsqueda fuzzy).
- Proxy inverso configurable para las peticiones a Deezer. LRCLIB se consulta directamente.
- TypeScript nativo con tipos estrictos.

## Requisitos

- Node.js 20 o superior (probado con Node 22+).
- pnpm gestionado por el workspace de `musify-mobile` (ejecuta los comandos desde la raíz del monorepo).
- Una cookie `arl` válida de Deezer (necesaria para resolver metadatos del track).

## Instalación

```bash
cd "K:\Musify Project\musify-mobile"
pnpm install
```

Este paquete vive en `packages/musify-lyrics`. No hay dependencias de producción: el proyecto usa únicamente módulos nativos de Node (`fetch`, `node:fs`, etc.).

## Configuración

Copia `.env.example` a `.env`:

```bash
cp .env.example .env
```

Edita `.env`:

```dotenv
DEEZER_ARL=<tu-arl-de-192-caracteres-hex>
DEEZER_PROXY=https://musify-proxy.api.karlincoder.com
DEEZER_TIMEOUT_MS=20000
```

### Cómo obtener la ARL

1. Inicia sesión en <https://www.deezer.com>.
2. Abre las herramientas de desarrollo del navegador.
3. Ve a **Application/Storage → Cookies → https://www.deezer.com**.
4. Copia el valor de la cookie `arl`.
5. Pégalo en `DEEZER_ARL`.

La ARL es una credencial de sesión: **no la compartas ni la subas a un repositorio**. `.env` no debe versionarse.

### Variables

| Variable | Obligatoria | Valor por defecto | Descripción |
| --- | --- | --- | --- |
| `DEEZER_ARL` | Sí | — | Cookie de sesión de Deezer. Debe tener 192 caracteres hexadecimales. |
| `DEEZER_PROXY` | No | `https://musify-proxy.api.karlincoder.com` | Base del proxy inverso para Deezer. Usa `none` para ir directo. |
| `DEEZER_TIMEOUT_MS` | No | `20000` | Timeout por petición, entre 1000 y 120000 ms. Se aplica a Deezer y a LRCLIB. |

El proxy debe aceptar peticiones con el formato:

```text
GET <base>/?url=<URL-destino-codificada-con-encodeURIComponent>
```

Las peticiones `POST` se reenvían con su cuerpo y cabeceras intactos.

## Uso

Desde la raíz del monorepo:

```bash
pnpm --dir packages/musify-lyrics lyrics <track-id|url> [opciones]
```

O entra en el paquete y usa el script directamente:

```bash
cd packages/musify-lyrics
pnpm lyrics <track-id|url> [opciones]
```

### Opciones

| Opción | Descripción |
| --- | --- |
| `--lrc` | Genera LRC sincronizado si la fuente devuelve líneas con tiempos. Si no, imprime texto plano y avisa. |
| `--json` | Genera JSON con metadatos del track, letra, sincronía y datos de la fuente. |
| `-o, --out FILE` | Guarda la salida en `FILE` en lugar de escribirla en la terminal. |
| `-h, --help` | Muestra la ayuda. |

### Ejemplos

Los ejemplos asumen que estás dentro de `packages/musify-lyrics`. Desde la raíz del monorepo, usa `pnpm --dir packages/musify-lyrics lyrics ...`.

```bash
# Texto plano
pnpm lyrics 369230171

# URL de Deezer
pnpm lyrics https://www.deezer.com/track/369230171

# LRC sincronizado
pnpm lyrics 369230171 --lrc -o believer.lrc

# JSON
pnpm lyrics 369230171 --json -o believer.json
```

Ejemplo de JSON:

```json
{
  "track": {
    "id": "369230171",
    "title": "Believer",
    "artist": "Imagine Dragons",
    "album": "Evolve",
    "contributors": ["Imagine Dragons"],
    "duration": 202,
    "durationText": "3:22",
    "releaseDate": "2017-06-09T00:00:00.000Z",
    "explicit": false
  },
  "lyrics": {
    "id": 2742650,
    "text": "First things first\nI'ma say all the words inside my head...",
    "copyright": null,
    "writers": null,
    "licence": null,
    "synced": [
      { "stamp": "[00:07.82]", "text": "First things first" }
    ]
  },
  "source": {
    "provider": "lrclib",
    "providerId": 2742650,
    "url": "https://lrclib.net/api/get/2742650",
    "deezerUserId": "123456789",
    "deezerViaProxy": true,
    "fallback": false,
    "fallbackReason": null,
    "match": {
      "trackName": "Believer",
      "artistName": "Imagine Dragons",
      "albumName": "Evolve",
      "duration": 204,
      "score": 100,
      "durationDelta": 2
    }
  }
}
```

## Códigos de salida

| Código | Significado |
| --- | --- |
| `0` | Éxito. |
| `2` | Error de uso o de configuración (falta la ARL, ARL con formato inválido, proxy/timeout inválidos, ID ausente). |
| `4` | Track no encontrado, sin letra o solo con versión instrumental en LRCLIB. |
| `5` | Error de red o de API (timeout, HTTP 5xx, respuesta no JSON) en Deezer o LRCLIB. |
| `1` | Error inesperado. |

## Cómo funciona

1. **Autenticación con Deezer.** El CLI hace `POST` a:
   ```text
   https://auth.deezer.com/login/arl?jo=p&rto=c&i=p
   ```
   con el cuerpo `{"arl":"..."}`. Deezer devuelve un JWT RS256. El JWT se guarda en memoria y se reutiliza durante la ejecución. Si el pipe responde con un error de JWT expirado o inválido, se renueva una vez.

2. **Metadatos del track.** Se consulta `pipe.deezer.com/api` con `Authorization: Bearer <jwt>`:
   ```graphql
   query Track($id: String!) {
     track(trackId: $id) {
       id
       title
       duration
       releaseDate
       isExplicit
       contributorNames
       album { id displayTitle releaseDate }
       hasSynchronizedLyrics
     }
   }
   ```

3. **Letra en LRCLIB.** Se busca la letra usando los metadatos del track:
   - Primero intenta `/api/get` con coincidencia exacta (título, artista, álbum, duración).
   - Si no hay coincidencia usable, usa `/api/search` y puntúa candidatos por:
     - Similitud de título (55%)
     - Similitud de artista (25%)
     - Similitud de álbum (8%)
     - Diferencia de duración (10%)
     - Bonus por tener sincronía (+2)
   - Se envían **todos los artistas/contributors** que devuelve Deezer, no solo el principal; así, en un feat se descarta la versión solista y se elige la colaboración.
   - Se exige coincidencia mínima de título (≥0.75) y artista (≥0.7), score total ≥65, se descartan versiones instrumentales y se prefiere letra sincronizada.
   - El JSON incluye `source.match` con el candidato elegido y `durationDelta`.

4. **Normalización y salida.** LRCLIB entrega `plainLyrics` y `syncedLyrics`. El CLI elimina las etiquetas de tiempo del texto plano, convierte los timestamps LRC a milisegundos y descarta líneas sin texto. Después renderiza texto plano, JSON o LRC.

## Proxy

Por defecto, las peticiones a Deezer pasan por:

```text
https://musify-proxy.api.karlincoder.com/?url=<URL-codificada>
```

Ventajas:
- Evita bloqueos de red del entorno local.
- Mantiene las cookies y el cuerpo de las peticiones de Deezer.

Para ir directo a Deezer:

```dotenv
DEEZER_PROXY=none
```

LRCLIB se consulta directamente, sin pasar por este proxy. Solo se envían el título, artista, álbum y duración del track; la ARL y el JWT de Deezer no se envían a LRCLIB.

> **Privacidad:** el proxy ve las peticiones que se le envían, incluida la ARL en el cuerpo del `POST` de autenticación. Si no confías en el proxy, usa `DEEZER_PROXY=none` o aloja el tuyo. No se debe enviar la ARL a proxies de salida de terceros.

## Limitaciones

- **Coincidencias de versión:** LRCLIB es una base comunitaria y puede tener varias versiones del mismo tema (estudio, directo, karaoke, compilaciones). El matching usa metadatos y duración, pero no es infalible. Revisa `source.match` y `durationDelta` en el JSON si la letra no parece la correcta.
- **Sincronía:** no todos los registros de LRCLIB tienen `syncedLyrics`. En ese caso `--lrc` cae a texto plano.
- **Dependencia de LRCLIB:** si LRCLIB no está disponible, el comando termina con código `5`.
- **ARL obligatoria:** la ARL se usa para resolver los metadatos del track en Deezer. Si la ARL no autentica, no se puede continuar.

### Qué se necesita

| Cuenta / modo | Resultado esperado |
| --- | --- |
| Free + CLI | Metadatos de Deezer y letra de LRCLIB. |
| Premium + CLI | Metadatos de Deezer y letra de LRCLIB. |
| Cualquiera + CLI | Metadatos de Deezer y letra de LRCLIB. |

## Desarrollo

```bash
# Compilar TypeScript
pnpm --dir packages/musify-lyrics build

# Ejecutar en modo desarrollo (con tsx)
pnpm --dir packages/musify-lyrics dev <track-id|url> [opciones]

# Ejecutar compilado
pnpm --dir packages/musify-lyrics lyrics <track-id|url> [opciones]
```

## Solución de problemas

| Síntoma | Causa probable | Solución |
| --- | --- | --- |
| `Falta DEEZER_ARL` | No existe `.env` o está vacío. | Copia `.env.example` a `.env` y pega la ARL. |
| `DEEZER_ARL no parece válida` | La cookie tiene espacios, comillas o no es de 192 hex. | Copia solo el valor de la cookie `arl`. |
| `Deezer rechazó la ARL (HTTP 4xx)` | ARL vencida, revocada o copiada mal. | Vuelve a iniciar sesión y copia una ARL nueva. |
| `No se pudo contactar con auth.deezer.com` | Red o proxy caído. | Prueba `DEEZER_PROXY=none` o revisa el proxy. |
| `No se pudo contactar con pipe.deezer.com` | Red, timeout o proxy. | Sube `DEEZER_TIMEOUT_MS` o revisa la conexión. |
| `LRCLIB no encontró una letra que coincida` | El track no está en LRCLIB o los metadatos no alcanzan el umbral. | Usa `--json` para revisar la búsqueda; prueba otro track. |
| `LRCLIB solo encontró una versión instrumental` | Solo hay versión instrumental en LRCLIB. | No hay letra disponible para este track. |
| `No se pudo contactar con LRCLIB` | Red o timeout. | Revisa la conexión; sube `DEEZER_TIMEOUT_MS` si hace falta. |
| `Deezer no encontró el track` | ID incorrecto. | Verifica el ID o la URL. |

## Seguridad y uso responsable

- La ARL equivale a una contraseña de sesión. No la publiques, no la incluyas en capturas y no la subas a Git.
- El proyecto no intenta eludir pagos, forjar cabeceras Premium ni usar credenciales de terceros.
- LRCLIB recibe únicamente metadatos públicos del track (título, artista, álbum y duración), no la ARL ni el JWT.
- Respeta los términos de servicio de Deezer, las condiciones de LRCLIB y la licencia de las letras.
- Usa el proxy con responsabilidad; no lo emplees para enviar credenciales a servicios no confiables.

## Licencia

ISC.