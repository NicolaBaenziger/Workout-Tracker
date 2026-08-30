# CLAUDE.md

This file provides guidance to Claude Code (claude.ai/code) when working with code in this repository.

**If `SESSION_NOTES.md` exists at the repo root, read it first** — it's a temporary handoff doc from the session that built this app, covering environment gotchas already solved, what's implemented vs. deliberately deferred, and in-progress work. Safe to delete once it's been read and absorbed.

## Commands

- `npm run dev` — start the Vite dev server
- `npm run build` — type-check (`vue-tsc -b`) then production build
- `npm run preview` — serve the production build locally
- `npm run test` — run the full Vitest suite once
- `npm run test:watch` — Vitest in watch mode
- `npm run coverage` — Vitest with v8 coverage
- Single test file: `npx vitest run src/lib/progression.spec.ts`
- Single test by name: `npx vitest run -t "test name"`

Requires **Node ≥22.12** (ideally the latest 22.x LTS). The toolchain (Vite 8/rolldown, jsdom 30) hard-requires it — on older Node, `npx vite` and Vitest fail outright (jsdom's ESM-only transitive dependency can't be `require()`d), not just a warning.

## Architecture

Single-user workout tracker, PWA, **local-only** — no backend, no auth. All persistence is IndexedDB via Dexie; there is no server or API layer anywhere in this codebase.

**Data flow**: `src/db/db.ts` defines the one `TrainingDB` (Dexie) instance and its four tables (`exercises`, `routines`, `mesocycles`, `workouts`). `src/composables/useLiveQuery.ts` is a small Vue-native reimplementation of `dexie-react-hooks`' `useLiveQuery` (Dexie's `liveQuery` piped into a Vue `shallowRef`). Each Pinia store in `src/stores/*.ts` is a thin wrapper: its reactive list *is* a live Dexie query result, and its actions call straight through to Dexie — there is no separate in-memory state to keep in sync.

**Domain model** (`src/types/index.ts`): `routines` and `mesocycles` are deliberately separate concepts, not variations of one thing:
- A **routine** is a static reusable exercise list (fixed sets/reps/weight), no progression logic.
- A **mesocycle** is a multi-week periodized block: each exercise has a rep range, a start weight, and a per-week weight increment. Weekly targets are *computed*, not stored — see `src/lib/progression.ts` (`calculateWeekTarget`, `calculateCurrentWeek`, `isMesocycleComplete`, `suggestNextCycleStartWeight`). Don't fold this math into the routine model or store precomputed weekly targets in the DB.

**Calculation modules are kept pure and UI-free** on purpose: `src/lib/progression.ts` (mesocycle math) and `src/lib/stats.ts` (volume, Epley 1RM estimate, PR detection via `getExerciseHistory`/`findPRs`). Views and stores call into these rather than recomputing volume/1RM/progression inline — reuse them instead of reimplementing.

**Routing/views**: `src/router/index.ts` lazy-loads one view per route from `src/views/`. `LogWorkoutView.vue` has three entry points into the same set/rep-logging UI — from a routine, from an active mesocycle day (targets pre-filled via `calculateWeekTarget`), or blank — all converging on the same `Workout` shape (`src/types/index.ts`) before being saved.

**Styling**: Tailwind v4 via the `@tailwindcss/vite` plugin — no `postcss.config`, no `tailwind.config.js`; config is CSS-first (`@import "tailwindcss"` in `src/style.css`).

**PWA**: configured in `vite.config.ts` via `vite-plugin-pwa`; manifest icon is `public/pwa-icon.svg`.

## Testing

Vitest + `@vue/test-utils` + `fake-indexeddb` (polyfill wired up in `src/test/setup.ts`, loaded via `vite.config.ts`'s `test.setupFiles`) so Dexie code runs against a real IndexedDB implementation in jsdom, without a browser. Tests are co-located as `*.spec.ts` next to the source they cover.

**Gotcha**: Dexie's `liveQuery` re-emits outside the microtask queue that `@vue/test-utils`' `flushPromises()` drains. A component test that writes through a store and then asserts on the rendered result must poll with `vi.waitFor(() => expect(...))`, not a single `await flushPromises()` — see `src/views/ExercisesView.spec.ts` for the pattern.

Tests are written alongside each module/component as it's built, not as a separate pass afterward — pure logic in `src/lib/` gets tests before/alongside the UI that calls it.
