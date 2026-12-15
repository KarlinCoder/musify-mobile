# apps/graphql-docs — Documentación GraphQL de Deezer (SpectaQL)

Documentación **estática** (un solo `index.html`) de la API GraphQL de Deezer
(`https://pipe.deezer.com/api`), generada con [SpectaQL](https://www.npmjs.com/package/spectaql).

A diferencia de `apps/docs` (sitio custom propio, se deja tal cual), esta carpeta usa la
herramienta estándar SpectaQL como devDependency del workspace.

## Contenido

| Archivo | Descripción |
| --- | --- |
| `spectaql.yml` | Config de SpectaQL (título, descripción, `fieldExpansionDepth: 2`) |
| `index.html` | Docs generadas — abrir en el navegador (incluye buscador) |
| `package.json` | Workspace project; script `docs` = genera el HTML |

El schema fuente **no vive aquí**: SpectaQL lo lee de
`../../apps/mobile/src/graphql/schema.graphql` (ver `introspection.schemaFile` en `spectaql.yml`).

## Regenerar la documentación

```sh
pnpm --dir apps/graphql-docs docs
# o desde la raíz:
pnpm docs:graphql
```

Escribe/actualiza `index.html` en esta misma carpeta.

## Actualizar el schema primero

`schema.graphql` es una foto del server obtenida por introspección. Para refrescarla:

1. Autenticación: `POST https://auth.deezer.com/login/arl?jo=p&rto=c&i=c` con cookie `arl=<tu ARL>`
   → devuelve un JWT (el ARL de la app vive en `apps/mobile/.env` → `EXPO_PUBLIC_DEEZER_ARL`).
2. `POST https://pipe.deezer.com/api` con `Authorization: Bearer <JWT>` y la
   introspection query estándar de GraphQL.
3. Convertir el resultado a SDL con `buildClientSchema` + `printSchema` del paquete `graphql`
   y guardarlo en `apps/mobile/src/graphql/schema.graphql`.
4. Regenerar los tipos de la app: `pnpm --dir apps/mobile codegen`.
5. Regenerar estas docs: `pnpm docs:graphql`.

> Nota: el server puede emitir SDL inválido (ej. `FlowConfig.assets` venía `@deprecated`
> cuando el campo de la interfaz `FlowMood.assets` no lo estaba, lo que GraphQL prohíbe).
> Si codegen falla tras refrescar, revisa los `@deprecated` de campos de interfaz.
