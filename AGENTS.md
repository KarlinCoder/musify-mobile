# AGENTS.md

## Commands

- Package manager is **pnpm 12** (pnpm-lock.yaml v9.0; CI pins pnpm 12 in `.github/workflows/react-native-cicd.yml`). Use `pnpm`, never npm/yarn.
- Monorepo (pnpm workspaces): apps in `apps/*` (`mobile` = Expo, `graphql-playground`, `graphql-docs`), libraries in `packages/*`. Run everything from the repo root; `pnpm` scripts there proxy with `--dir`.
- Dev server: `pnpm start` (or `pnpm android` / `pnpm ios` / `pnpm web`) — proxies to `apps/mobile`.
- Verification: `pnpm typecheck` (`tsc --noEmit` in every workspace) and `pnpm lint` (`expo lint`; flat ESLint config is committed at `apps/mobile/eslint.config.js`). There is **no test suite** — no `test` script anywhere in the repo.
- GraphQL codegen: `pnpm graphql:codegen` (apps/mobile, emits `src/graphql/generated/index.ts`). Also `pnpm --dir packages/deezer-sdk codegen` to regenerate the SDK's types.
- DB schema (Drizzle): `pnpm db:generate` (drizzle-kit in `apps/mobile`).
- GraphQL playground: `pnpm playground` (Vite web + Node API server on :4010 to exercise `deezer-graphql` from a browser).
- GraphQL docs: `pnpm docs:generate` (SpectaQL static docs in `apps/graphql-docs`).
- Android APK: `eas build --platform android --profile production-apk` from `apps/mobile` (profiles in `apps/mobile/eas.json`). CI (`.github/workflows/react-native-cicd.yml`) instead does a **local** build with the `development` profile and creates a draft GitHub Release; `[skip ci]` in the commit message skips it.

## Architecture

- Expo SDK 57 + expo-router, React 19, Reanimated 4. Routes are in `apps/mobile/src/app/`: root `_layout.tsx` (Drawer, gates splash on `useLoadAppFonts`) wraps a `(tabs)` group holding all pages (`(tabs)/index.tsx`, `album/[id]/`, `artist/[id]/`, `playlist/[id]/`, `charts/`, `my-library/`, `downloads/`, `settings/`, `arl-manager/`, `testing/`, ...).
- Path aliases (in `apps/mobile/tsconfig.json`): `@/*` → `src/*`, `@/assets/*` → `src/assets/*`.
- Styling is **uniwind v1 + Tailwind v4** (not NativeWind; `uniwind` in deps, `uniwind/metro` in `metro.config.js`). Theme tokens are in `src/global.css` `@theme`: `--color-primary`, `--color-text`, `--color-text-muted`, `--color-background-dark`, and `--font-spotify-*`. `src/uniwind-types.d.ts` is generated — don't hand-edit.
- GraphQL documents live in `src/graphql/queries/*.graphql` (+ `mutations/`); shared fragments in `queries/fragments.graphql` are pulled in with `#import`. They are NOT imported directly at runtime — run `pnpm graphql:codegen` to emit typed `DocumentNode`s into `src/graphql/generated/index.ts`, then `import { GetHomeDataDocument } from "@/graphql/generated"` and `print()` it for `client.run`. Schema: `src/graphql/schema.graphql`. Babel's `inline-import` plugin can also inline `.graphql`/`.sql` files as strings.
- Data layer: `src/services/deezer.service.ts` maps `deezer-sdk` + `deezer-public-sdk` results to ambient types; `src/services/downloadQueue.ts` uses `deezer-gw` + `deezer-downloader`. State: TanStack Query + Zustand (`src/stores/`); local DB: Drizzle + expo-sqlite in `src/db/`.
- Result shapes (`Track`, `AlbumFull`, `MFTrack`, `MFAlbum`, `MFTrackPage`, ...) are ambient globals in `apps/mobile/src/types/musify.d.ts` (plus `globals.d.ts`) — no import needed.
- React Compiler is enabled (`app.json` experiments) — don't hand-roll `useMemo`/`useCallback` optimizations.
- ARL comes from `process.env.EXPO_PUBLIC_DEEZER_ARL` (set in the untracked `apps/mobile/.env`); read by `deezer.service.ts` and `stores/useDownloadStore.ts`. The `(tabs)/arl-manager` screen is a UI stub, not the source of the ARL.

## Packages

All packages expose TypeScript sources directly (`exports` → `./src/index.ts`); Metro/tsx transpile them — there is no build step.

- `packages/deezer-arl` — creates a temporary Deezer account (autolog) and returns its ARL (expo-crypto based).
- `packages/deezer-public-sdk` — typed client for the **public** API (`api.deezer.com`), no auth. Flat API: `createDeezerPublicClient(...)` with `getTrack`/`getChart`/`getGenres`/`search*`/... plus `request()` and `getNext()` for pagination. Consumed by `apps/mobile/src/services/deezer.service.ts`.
- `packages/deezer-sdk` — unofficial client for Deezer's GraphQL API (pipe.deezer.com), ARL auth + optional proxy. Regenerate types with `pnpm --dir packages/deezer-sdk codegen`.
- `packages/deezer-graphql` — newer GraphQL client for pipe.deezer.com: ARL→JWT auth, proxy wrapper, 401/403 retry. Used by `deezer-downloader` and `apps/graphql-playground`.
- `packages/deezer-gw` — client for Deezer's `gw-light.php` private API (ARL auth, optional proxy). Consumed by the app's `downloadQueue.ts`. No codegen.
- `packages/deezer-downloader` — downloads and decrypts tracks by ID (deemix crypto, id3 tagging via `musify-musicxmatch`); depends on `deezer-graphql` + `deezer-gw`.
- `packages/musify-musicxmatch` — lyrics from Musixmatch without an API key (web API signed with HMAC-SHA256). No production deps; React Native compatible.
- `packages/musify-lyrics` — library (React Native compatible): `LrclibClient` with **LRCLIB as the sole lyrics provider**; Deezer is used only for track metadata via ARL. Config in `packages/musify-lyrics/.env` (`DEEZER_ARL`, `DEEZER_PROXY`); copy from its `.env.example`.
- `packages/musify-core` — standalone RN core (auth, crypto, stream, storage, download objects over expo-* modules). Not referenced by any workspace yet.
- `packages/shared` — proxy/cookies/logger utilities for the Deezer packages.

## Gotchas

- Musify proxy rejects any target URL whose path contains `search` with `PROXY_UNREACHABLE` (even for other hosts). `deezer-public-sdk` works around it by rewriting `/search*` → `/%73earch*`; Deezer decodes `%73` as `s`. Any other client routed through the proxy must do the same.
- Custom fonts: `useLoadAppFonts` registers `"Spotify-Bold"`, `"Spotify-Medium"`, `"Spotify-Regular"`, `"Spotify-Mono"` (TTFs in `src/assets/fonts/SpotifyMix-*.ttf`). `global.css` defines `--font-spotify-*`; the utilities are `font-spotify-bold` etc., NOT `font-title`/`font-secondary`.
- There is no global offline/mock mode: `apps/mobile/mock-data.ts` only feeds the `find-search` and `diary` screens. `deezer.service.ts` always hits the real Deezer APIs.
- Root-level `test-*.ts` / `test-*.mts` files are one-off scratch debug scripts — some contain hardcoded ARLs. An ARL is a session credential: never commit or echo it.
- The root `README.md` install/structure sections are partly stale (references a non-existent root `.env.example` and the old root-level routes); trust this file and the package.json scripts.
