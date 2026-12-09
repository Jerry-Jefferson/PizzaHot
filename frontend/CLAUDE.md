# Frontend — CLAUDE.md

Vue 3 + Vite SPA. Run every command from `frontend/`. The Vite dev server proxies `/api` and `/uploads` to `http://localhost:3000` (the gateway), so the backend must be running for `npm run dev`.

## Commands

```bash
npm run dev                      # Vite dev server
npm run build                    # vue-tsc --build (type-check) + vite build, in parallel
npm run lint                     # eslint . --max-warnings=0, then lint:i18n (eslint.i18n.config.ts)
npm run lint:fix                 # also sorts imports and deletes unused imports
npm test                         # vitest run
npx vitest run tests/unit/views/HomeView.spec.ts     # single file
npx vitest run -t "accepts a valid email"             # single test by name
npm run test:cov
npm run format / format:check
```

## CI

`.github/workflows/frontend-ci.yml` (triggers on `frontend/**`): lint, type-check, unit tests, build.

## Stack

Vue 3 `<script setup lang="ts">` (enforced by ESLint), vue-i18n (Composition API, `en` + `de`), Vue Router, Pinia setup stores over `services/api` (server state; no query cache), Vuelidate, PrimeVue 5 (Aura) + Tailwind CSS v4 + `tailwindcss-primeui`, Vitest + `@vue/test-utils` (jsdom).

## Structure

- `@/` aliases `src/`. Tests live in `frontend/tests/unit/`, mirroring `src/` (`src/stores/cart.ts` → `tests/unit/stores/cart.spec.ts`); see the `unit-testing` and `integration-testing` skills.
- `views/` (routed pages) rendered inside role layouts (`layouts/CustomerLayout`, `AdminLayout`, `AuthLayout`); `components/base/` holds reusable `Base*` UI, other `components/<feature>/` folders are feature components; `stores/<domain>.ts` hold server state (fetch actions, mutations, shared helpers in `stores/helpers/`: fetches go through `latest-request.ts`, counts through `load-total.ts`, `$reset` registered in `reset-stores.ts`); `composables/<domain>/` hold UI and form logic only (`common/useAction`, `common/usePolling`, `common/usePagedList`, `common/useLoadState`, `common/usePageQuery`, `common/useSearchPageQuery`); HTTP goes only through `services/api/<resource>.ts` (shared interceptors and error mapping in `services/interceptors.ts` / `services/errors.ts`).
- CSS layer order is declared in `src/assets/styles/main.css` (`theme, base, primevue, components, utilities`) and must match `cssLayer` in `src/plugins/primevue.ts` — this is what lets Tailwind utilities override PrimeVue styles.

## Localization

- Every user-facing string goes through `t()` from `useI18n()`; messages live in `src/locales/{en,de}/<namespace>.json` (`src/locales/README.md` has the checks and the German glossary). Only the English core bundle is in the entry chunk; German, account (`checkout`/`orders`/`profile`) and admin messages load per route through `i18n/load-messages.ts` — see the README before adding a namespace. Prices, numbers and dates go through `useFormat()`; the currency stays USD.
- `stores/locale.ts` owns the selected locale. `useLocaleSync()` (in `App.vue`) applies it to vue-i18n, `<html lang>`, PrimeVue and the document title; `useAccountLocaleSync()` saves a switch to the signed-in account, so emails go out in that language.
- Server errors are translated from `ApiError.code` (`errors.api.*`) and field issue codes (`validation.*`), never from the English `message`.
- Rules for components are in the `vue-component` skill.

## Tooling gotchas

- ESLint (`eslint.config.ts`) uses `typescript-eslint` `strictTypeChecked` with the project service. Plain TypeScript can't read `.vue` files, so `env.d.ts` declares a `*.vue` module fallback; removing it makes every `.vue` import an "unsafe error-typed value".
- Type-checking uses TypeScript 6 via `vue-tsc --build` across `tsconfig.app.json` / `tsconfig.node.json` / `tsconfig.vitest.json`.
- npm 11.4.x crashes (`Cannot read properties of null (reading 'edgesOut')`) when adding packages here; use npm ≥ 12 (`npx -p npm@12 npm install <pkg>`). `allowScripts` in `package.json` whitelists `vue-demi`'s postinstall.

## Skills

`vue-component` (components, composables), `pinia-store` (server and global client state), `unit-testing`, `integration-testing`.
