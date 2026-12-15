# deezer-graphql

Cliente GraphQL para la API privada de Deezer (`pipe.deezer.com`) con autenticación mediante ARL y proxy opcional.

## Características

- Autenticación automática mediante ARL (obtención y renovación de JWT)
  - Conciencia de TTL: el JWT de Deezer vive ~360 s, y el cliente lo renueva solo cuando quedan 30 s o menos de margen (decodificando `exp`/`iat` del token). Tolerante a relojes locales desfasados: si el token ya nace "caducado" localmente, confía en el TTL medido (`exp - iat`) desde el momento del fetch.
- Reintento automático ante códigos 401/403 (renueva el JWT y reintenta una vez)
- Soporte para proxy opcional para evitar bloqueos de IP
- Tipado estricto con TypeScript
- Sin dependencias pesadas

## Instalación

```bash
pnpm add deezer-graphql
```

## Uso

```typescript
import { createDeezerGraphQLAuth } from "deezer-graphql";

const client = createDeezerGraphQLAuth("TU_ARL_AQUI", {
  proxy: {
    wrapRequests: true,
    // extraProxy: "http://user:pass@host:port" // opcional
  },
});

// Ejecutar una consulta GraphQL
const data = await client.run(`
  query GetTrack($id: String!) {
    track(id: $id) {
      id
      title
      artist { name }
    }
  }
`, { id: "123456" });
```

## API

### `createDeezerGraphQLAuth(arl: string, options?: DeezerGraphQLOptions)`

Crea una instancia del cliente autenticado.

**Opciones:**
- `proxy.wrapRequests` (boolean): Si `true`, todas las peticiones pasan por el proxy configurado.
- `proxy.extraProxy` (string): URL del proxy adicional (formato `http://user:pass@host:port`).
- `showLogs` (boolean): Muestra logs de depuración (no implementado completamente).

### `client.run(query: string, variables?: Record<string, unknown>): Promise<unknown>`

Ejecuta una consulta/mutación GraphQL. Maneja automáticamente la autenticación y reintentos.

### `client.jwtTtlSeconds: number` (getter)

Segundos restantes del JWT cacheado: `0` si no hay JWT, `-1` si el token no trae claim de `exp`.

### `client.invalidateJwt(): void`

Descarta el JWT cacheado y su metadata de TTL; la siguiente consulta renueva el token.

## Licencia

GPL-3.0-or-later