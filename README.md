# Cas d'étude Theodo — OpenAPI → TypeScript Code Generation

Complete implementation of the CentraleSupélec MDE industrial case study with Theodo ([CasEtude](https://wdi.centralesupelec.fr/mde/CasEtude/)), applying MDE model-to-text (M2T) code generation to a Spotify Blind-Test React/TypeScript web app using the [OpenAPI](https://www.openapis.org/) specification.

## What Was Completed

### Part 1 — Custom M2T Generator (`scripts/generate-spotify-client.js`)
Generates TypeScript types for all 90 schemas in `openapi.json` into `src/lib/spotify/model/`:
- **Simple types:** `number` / `integer` → `number`, `string` → `string`, `boolean` → `boolean` (e.g. `Key.ts`, `Tempo.ts`)
- **Structured objects & required fields:** `type: "object"` with `properties` and `required` (`?` for optional fields; safe fallback `Record<string, unknown>` when `properties` is absent — e.g. `AuthorObject.ts`, `ImageObject.ts`)
- **Cross-file type imports (`$ref`):** resolves `#/components/schemas/<Name>`, deduplicates imports via a `Set`, avoids self-imports (e.g. `AudioFeaturesObject.ts`)
- **Arrays (`type: "array"`):** recursive `items` resolution (`string[]`, `ImageObject[]` — e.g. `AlbumBase.ts`)
- **Union types (`oneOf`):** parenthesized unions `(A | B)` so array precedence `(TrackObject | EpisodeObject)[]` is preserved (e.g. `QueueObject.ts`)
- **Intersection types (`allOf`):** combines schemas with `&`, checked before `type: "object"` so schemas carrying both `type: "object"` and `allOf` resolve cleanly (e.g. `AudiobookObject.ts`)
- **Enumerations (`enum`):** string literal unions `"market" | "product" | "explicit"` (e.g. `AlbumRestrictionObject.ts`)

### Part 2 — Library-Based M2T Generator (`Orval`) & App Integration
- Installed `orval` and ran `npx orval` (configured in `orval.config.ts`) to generate typed API clients in `src/lib/spotify/api/` and models in `src/lib/spotify/model/`.
- Wired `src/lib/sources/orvalSource.ts` to call the Orval-generated `getUsersSavedTracks({ limit: 50 }, { headers: { Authorization: \`Bearer ${token}\` } })` instead of a hand-written `fetch`.

> **Note:** Both `npm run generate-spotify-client` (Part 1) and `npx orval` (Part 2) write to `src/lib/spotify/model/`. Currently the directory contains the Orval-generated output so `src/lib/spotify/api/` compiles cleanly with `tsc --noEmit`. Re-run `npm run generate-spotify-client` at any time to inspect the custom generator's 90 files (and `npx orval` afterwards to restore the full API client).

## What to Remember from This Case Study

1. **OpenAPI is an industrial metamodel** for HTTP REST APIs (endpoints, HTTP methods, request/response schemas, status codes) — one spec acts as the single source of truth between backend and frontend.
2. **M2T transformation in practice:** writing `generate-spotify-client.js` is literally an M2T transformation from the OpenAPI AST (`openapi.json`) to TypeScript concrete syntax — recursive traversal + symbol/import tracking (`imports` `Set`).
3. **Don't reinvent the wheel in production:** tools like **Orval** (or OpenAPI Generator) turn the same OpenAPI model into fully typed HTTP clients + React Query / SWR hooks + mocks with zero manual boilerplate, eliminating client/server contract drift.

## How to Run

```bash
# 1. Run the custom M2T TypeScript model generator (Part 1)
npm run generate-spotify-client

# 2. Run Orval to generate the full typed API client + models (Part 2)
npx orval

# 3. Type-check the whole app + generated client
npx tsc --noEmit

# 4. Run the Blind-Test dev server (default 'playlist' source works without a Spotify token)
npm run dev
```

*(Note: if `vite` complains about `esbuild` postinstall scripts being blocked by npm config, run `npm rebuild esbuild` or `npm install-scripts approve esbuild`.)*
