---
name: vue-component
description: Create a new Vue 3 component in the PizzaHot frontend (frontend/src) with <script setup lang="ts"> and the Composition API only — never the Options API. Use when adding a view, a reusable base/UI or feature component, a composable (use...) or a Pinia store. Covers naming and location, typed defineProps/defineEmits, dumb presentational components, composables vs. Pinia stores vs. local state, translated text and locale-aware formatting (vue-i18n, useFormat), PrimeVue + Tailwind token styling, and useRouter/useRoute.
---

# Vue Component Skill

Paths are relative to `frontend/`. Follow the no-unnecessary-comments rule in `CLAUDE.md`.

**Banned:** Options API — `export default {}`, `defineComponent({...})`, `data()`, `methods`, `computed: {}`, `watch: {}`, lifecycle options, `this`, options-style Pinia stores. Use `ref`, `computed()`, `watch()`, `onMounted()` from `vue` inside `<script setup lang="ts">`.

## Location & naming

| Kind | Path | Example |
|---|---|---|
| View (route page, the "ViewModel") | `src/views/<Name>View.vue` | `PizzaMenuView.vue` |
| Base component (app-agnostic, dumb) | `src/components/base/Base<Name>.vue` | `BaseCard.vue` |
| Feature component (domain-shaped, dumb) | `src/components/<feature>/<Name>.vue` | `pizza/PizzaCard.vue` |
| Composable / store / types | `src/composables/use<Name>.ts`, `src/stores/<domain>.ts`, `src/types/<domain>.types.ts` | `usePizzas.ts`, `cart.ts`, `pizza.types.ts` |

- A few unexported types used by one component may stay in its `<script setup>`; the rest go in `src/types/<domain>.types.ts`.
- PascalCase, always multi-word. Import via `@/`. Register views in `src/router/index.ts` with a `name`. Only views touch the router, stores, composables and APIs; everything below receives props.

## `<script setup>` skeleton

```vue
<script setup lang="ts">
import Button from "primevue/button";
import { useI18n } from "vue-i18n";

import BaseCard from "@/components/base/BaseCard.vue";
import { useFormat } from "@/composables/common/useFormat";
import type { Pizza } from "@/types/pizza.types";

interface PizzaCardProps {
  pizza: Pizza;
}

interface PizzaCardEmits {
  addToCart: [pizzaId: string];
}

const { pizza } = defineProps<PizzaCardProps>();
const emit = defineEmits<PizzaCardEmits>();

const { t } = useI18n();
const { formatPrice } = useFormat();
</script>

<template>
  <BaseCard :title="pizza.name" :subtitle="formatPrice(pizza.price)">
    <Button
      :label="t('pizza.addToCart')"
      :aria-label="t('pizza.addNamedToCart', { name: pizza.name })"
      @click="emit('addToCart', pizza.id)"
    />
  </BaseCard>
</template>
```

- Never mutate props; use `defineModel<T>()` for two-way binding, and `defineSlots<...>()` only for scoped or generic slots.
- Named functions need explicit return types; type imports are inline (`import { type Ref, ref } from "vue"`). Import PrimeVue components per file; `npm run lint:fix` sorts imports.

## Logic: composables, Pinia, local state

| State | Where |
|---|---|
| Server data and global client state (auth user, preferences) | Pinia **setup** store `src/stores/<domain>.ts` — see the `pinia-store` skill |
| Mutation in-flight flag | `useAction(store.action)` → `{ run, isRunning() }` in the component; per item: `useAction(store.action, { keyOf })` → `isRunning(key)` |
| Reusable UI logic (pagination, search, Vuelidate forms, polling) | Composable `use<Name>()` |
| One component's UI state | Local `ref` |

- Fetching: the view triggers store actions — `watch(input, action, { immediate: true })` for reactive inputs, otherwise call the action in setup with `.catch(logError("<context>"))`. Paginated lists use `usePagedList`; other status flags come from `useLoadState({ data, isLoading, error })`.
- Mutations: `await run(...)` inside `try`/`catch`; toasts, navigation and confirm dialogs stay in the view, never in stores.
- Composables: one concern, explicit return type, accept `MaybeRefOrGetter<T>` + `toValue()`, return refs. Stores: read state with `storeToRefs()`, call actions directly; only in views, not dumb components.
- Routing: `useRoute()` / `useRouter()` only; navigate by name (`router.push({ name: "pizza-details", params: { id } })`) and `await` it or attach `.catch(logError("<context>"))` — never `void`. Keep filters/search/page in `route.query`.

## Text, translations and formatting

Every user-facing string comes from `src/locales/{en,de}/<namespace>.json` (English is the source; German has the same keys and placeholders). `npm run lint` fails on raw template text and missing keys; `tests/unit/locales/locales.spec.ts` fails on unused keys and key or placeholder drift.

| Case | Rule |
|---|---|
| Template text | `const { t } = useI18n()`, then `{{ t("menu.title") }}`, `:label="t('common.cancel')"`. No global `$t`. `aria-label`, `alt`, `title` and sr-only text are translated too. `Base*` text props default to `t()` (`label ?? t("common.quantity.label")`) |
| Keys | `namespace.area.item` in camelCase; one JSON file per namespace, added to a bundle in both locales (core, account or admin — see `src/locales/README.md`). Reuse shared words in `common.*` |
| Params, plurals, rich text | Named params, never concatenated fragments: `t("orders.moreItems", { count })`. Plurals: `"{count} pizza \| {count} pizzas"` → `t("menu.count", n)`. Links or bold parts: `<i18n-t keypath="…" tag="p">` with slots |
| Enum labels | Constants hold `labelKey: MessageKey` (`ORDER_STATUS_META`), views call `t(meta.labelKey)`. Never show a raw enum value |
| Validation, toasts, confirms | `helpers.withMessage(() => t("validation.required"), required)` (lazy, so it updates on a language switch); callers pass translated text to `showSuccess`, `showError`, `confirmDanger` |
| Server errors | `getErrorMessage(error, i18n)` / `applyServerError` translate `ApiError.code` via `errors.api.*`. Compare codes with `API_ERROR_CODES`, never error text |
| Page titles | Routes declare `meta.titleKey`; `useLocaleSync` re-applies it on a language switch |
| Numbers, prices, dates | `useFormat()` (`formatPrice`, `formatOrderDateTime`, `currencyAffix`, `intlLocale` …). Never hard-code `$`, `en-US` or a date pattern; bind `InputNumber`'s `:locale` to `intlLocale` |
| Not translated | Admin-entered content (pizza and ingredient names), `APP_NAME`, native language names in `LOCALE_OPTIONS` |

## Template & styling

- Compose view → feature → base/PrimeVue. Duplicated markup means a missing component; vary layout with slots, not boolean-prop piles. Stable `:key` on `v-for` (never the index), no `v-if` with `v-for`. Use PrimeVue for controls, configured via props (`severity`, `size`, `text`, `invalid`) or `pt`.
- Style with Tailwind + `tailwindcss-primeui` tokens only — no hard-coded colors, no `!important`, no `<style>` for what utilities do; dark mode via `dark:` (`.app-dark`): `bg-primary` `text-primary-contrast` · `bg-surface-0 dark:bg-surface-900` · `text-color` `text-muted-color` · `bg-emphasis` `bg-highlight` · `border-surface` `rounded-border`.

**Done when:** `npm run type-check` and the full `npm test` pass. The post-edit hook already runs lint and related tests; add `npm run lint` after shell edits, moves or deletions, which the hook doesn't see.
