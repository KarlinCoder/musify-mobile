# Musify

**Musify** es una aplicación móvil de música construida con **Expo** y **Expo Router**, que permite a los usuarios explorar, buscar y disfrutar de música de Deezer.

## Tabla de Contenidos

- [Descripción](#descripción)
- [Características](#características)
- [Tecnología](#tecnología)
- [Requisitos Previos](#requisitos-previos)
- [Instalación](#instalación)
- [Disponibilidad de Scripts](#disponibilidad-de-scripts)
- [Estructura del Proyecto](#estructura-del-proyecto)
- [Configuración](#configuración)
- [Despliegue](#despliegue)

## Descripción

Musify es una aplicación completa de streaming de música que se integra con la API de Deezer. Los usuarios pueden:

- Explorar canciones, álbumes, artistas y playlists
- Buscar música por título, artista o álbum
- Gestionar su biblioteca personal
- Ver letras de canciones
- Descargar contenido para escucha offline

La aplicación está diseñada para ofrecer una experiencia similar a Deezer con una interfaz limpia y nativa.

## Características

- ✅ Integración con Deezer API (a través de `deezer-sdk`)
- ✅ Búsqueda de canciones, álbumes y artistas
- ✅ Biblioteca personal con Tracks y Álbumes guardados
- ✅ Reproducción de música (incluyendo playback en background)
- ✅ Componentes de UI nativos con `@expo/ui` y `NativeWind` (Tailwind v4)
- ✅ Navegación basada en archivos con `Expo Router`
- ✅ Gestión de estado con `TanStack Query` y estado local con `Zustand`
- ✅ Base de datos local con `Expo SQLite` y `Drizzle ORM`
- ✅ Carga de fuentes y optimización con React Compiler
- ✅ Modo offline con datos mock (`localDevMode`)

## Tecnología

| Capa | Tecnología |
|------|-----------|
| **Framework** | Expo SDK 57 + React 19 |
| **Routing** | Expo Router (file-based routes) |
| **Styling** | NativeWind (Tailwind CSS v4) |
| **State Management** | TanStack Query + Zustand |
| **API Client** | Deezer SDK (custom ARL-based auth) |
| **Database** | Expo SQLite + Drizzle ORM |
| **Animations** | React Native Reanimated 4 |
| **Gestures** | React Native Gesture Handler |
| **UI Components** | @expo/ui, @react-navigation, @expo/vector-icons |

## Requisitos Previos

- **Node.js** >= 20.x
- **pnpm** (gestor de paquetes)
- **Expo CLI** (`npm install -g expo-cli` o usar `pnpm expo`)
- **Android SDK** o **iOS** (para correr en dispositivo/emulador)
- Cuenta de Deezer ARL (ver Configuración)

## Instalación

```bash
# 1. Clonar el repositorio
git clone <url-del-repositorio>
cd musify-mobile

# 2. Instalar dependencias
pnpm install

# 3. Instalar dependencias nativas
npx expo install

# 4. Configurar variables de entorno
cp .env.example .env
# Editar .env con tus configuraciones
```

### Configuración de Deezer ARL

Para que la aplicación funcione con Deezer, necesitas obtener un ARL (Auth Refresh Token):

1. Ve a la herramienta de autolog en el paquete `deezer-arl`
2. Sigue las instrucciones para crear una cuenta temporal de Deezer
3. Copia el ARL generado al archivo `.env`:

```
DEEZER_ARL=tu_arl_aqui
```

Opcional: configurar proxy extra si es necesario:
```
EXTRA_PROXY_URL=http://tu-proxy:puerta
```

## Disponibilidad de Scripts

| Script | Descripción |
|--------|-------------|
| `pnpm start` | Iniciar servidor de desarrollo de Expo |
| `pnpm android` | Ejecutar en Android (emulador o dispositivo) |
| `pnpm ios` | Ejecutar en iOS (macOS solo) |
| `pnpm web` | Ejecutar en navegador web |
| `pnpm lint` | Ejecutar linter (ESLint + Prettier) |
| `pnpm typecheck` | Verificar tipos de TypeScript |
| `pnpm db:generate` | Generar migraciones de base de datos Drizzle |

## Estructura del Proyecto

```
musify-mobile/
├── apps/mobile/          # Aplicación Expo principal
├── packages/
│   ├── deezer-arl/       # Creación de cuentas temporales Deezer
│   ├── deezer-sdk/       # Cliente GraphQL de Deezer
│   ├── deezer-downloader/ # Descifrado y descarga de tracks
│   ├── musify-lyrics/    # CLI de letras (Deezer + fallback LRCLIB)
│   └── musify-musicxmatch/ # Letras de Musixmatch sin API key (web firmada)
├── mock-data.ts          # Datos mock para modo offline/localDevMode
├── eas.json              # Configuración de EAS Build/Update
├── tsconfig.json         # Configuración TypeScript con path aliases @/*
└── global.css            # Tema Global (NativeWind/Tailwind v4)
```

### Rutas Importantes en `apps/mobile/src/app/`

- `/` - Pantalla de inicio (home)
- `/album/[id]` - Detalle de álbum
- `/artist/[id]` - Detalle de artista
- `/search` - Búsqueda de música
- `/my-library` - Biblioteca personal
- `/downloads` - Downloads management
- `/premium` - Pantalla premium/plans

### Path Aliases (en `tsconfig.json`)

- `@/*` → `apps/mobile/src/*`
- `/assets/*` → `apps/mobile/src/assets/*`

## Configuración Adicional

### EAS Build

La configuración de EAS está en `eas.json`. Los perfiles disponibles:

- `development` - Para desarrollo con expo start
- `preview` - Builds de preview para pruebas
- `production-apk` - APK de producción para tiendas

```bash
eas build --platform android --profile production-apk
```

### Base de Datos

La app usa Drizzle ORM con Expo SQLite. Las migraciones se generan con:

```bash
pnpm db:generate
```

### Modo Offline/Mock

Para desarrollo sin conexión o testing, la app tiene datos mock en `apps/mobile/mock-data.ts`. El servicio de Deezer se configura para usar estos datos automáticamente cuando no hay conexión o cuando está activado el modo local.

## Licencia

MIT - Copyright (c) 2026 Musify

---

*🎧 Construido con ❤️ usando Expo, React Native y la comunidad de desarrolladores.*