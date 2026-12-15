# shared

Utilidades compartidas por los paquetes de Deezer (proxy, cookies, logger, constantes).

## Contenido

- **`proxy.ts`**: Funciones para configurar y usar proxies HTTP/HTTPS
- **`cookies.ts`**: Utilidades para parsear y serializar cookies
- **`logger.ts`**: Logger simple con niveles de log
- **`constants.ts`**: Constantes compartidas entre paquetes
- **`types.ts`**: Tipos TypeScript compartidos

## Instalación

```bash
pnpm add shared
```

## Uso

```typescript
import { proxy, cookies, logger } from "shared";

// Proxy
const proxiedUrl = proxy.wrapUrl("https://api.deezer.com/track/123", "http://user:pass@host:port");

// Cookies
const cookieHeader = cookies.serialize({ arl: "xxx", sid: "yyy" });
const parsed = cookies.parse("arl=xxx; sid=yyy");

// Logger
logger.info("Iniciando proceso...");
logger.error("Error:", error);
```

## Licencia

GPL-3.0-or-later