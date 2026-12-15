# graphql-playground

Mini playground web para probar `packages/deezer-graphql` desde el navegador.

## Cómo funciona

- `pnpm playground` (desde la raíz) levanta dos procesos:
  - `server/api.ts` con tsx (puerto **4010**): corre el paquete real —JWT con cookie ARL, proxy wrapper, retry 401/403— y expone `POST /api/run`.
  - Vite (puerto **5173**): la UI, con proxy de `/api` hacia el server.
- El paquete corre en Node y no en el navegador porque este no puede setear la cookie `arl` (header prohibido) ni saltarse CORS de `auth.deezer.com`/`pipe.deezer.com`.
- El HTTP status que muestra la UI sale de `auth.lastResponseStatus`, un getter añadido a `deezer-graphql` (espejo del de `deezer-sdk`).

## Uso

1. `pnpm playground` y abrí http://localhost:5173.
2. Presets de query (Track / Álbum / Artista / Búsqueda) o escribí la tuya; variables JSON opcionales.
3. ⚙ Configuración: ARL, Proxy wrapper, extraProxy y "Mostrar logs" — se persiste en localStorage del navegador.
4. La respuesta se muestra coloreada con tiempo y HTTP status; los logs del paquete aparecen en el panel de abajo.
