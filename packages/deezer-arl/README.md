# deezer-arl

Genera una cuenta temporal de Deezer mediante el flujo de "autolog" y devuelve su ARL (Access Token). Incluye configuración automática de perfil (artistas favoritos, onboarding, país, idioma).

## Características

- Creación de cuentas temporales usando email desechable (mail.tm)
- Flujo completo de autolog de Deezer
- Configuración automática del perfil:
  - Agrega artistas favoritos por defecto
  - Completa el onboarding de selección de artistas
  - Configura país de recomendaciones y idioma
- Manejo de cookies y tokens de sesión
- Proxy opcional para evitar rate limits

## Instalación

```bash
pnpm add deezer-arl
```

## Uso

```typescript
import { getDeezerTokens } from "deezer-arl";

const { arl, ...accountData } = await getDeezerTokens();
console.log("ARL:", arl);
// Usa el ARL con deezer-graphql o deezer-sdk
```

## API

### `getDeezerTokens(): Promise<{ arl: string; ... }>`

Crea una cuenta temporal de Deezer, la configura y devuelve el ARL junto con otros datos de la cuenta.

### Constantes exportadas

- `PROXY_URL`: URL del proxy principal
- `USER_AGENT`: User-Agent usado en las peticiones
- `DEFAULT_FAVORITE_ARTISTS`: Lista de artistas agregados por defecto
- `DEFAULT_RECOMMENDATION_COUNTRY`: País para recomendaciones (US)
- `DEFAULT_LANGUAGE`: Idioma de la cuenta (es)

### Errores exportados

- `DzArlError`: Error base
- `DeezerError`: Errores de la API de Deezer
- `MailTmError`: Errores del servicio de email temporal
- `NetworkError`: Errores de red
- `ValidationError`: Errores de validación de datos

## Flujo interno

1. Obtiene un email temporal de mail.tm
2. Inicia flujo autolog con Deezer
3. Verifica disponibilidad del email
4. Valida restricciones de registro
5. Crea la cuenta
6. Autentica la sesión y obtiene cookies
7. Configura país e idioma
8. Ejecuta `seedDeezerAccount` (favoritos, onboarding, recomendaciones)

## Licencia

GPL-3.0-or-later