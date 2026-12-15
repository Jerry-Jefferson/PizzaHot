---
name: vue-component
description: Create a new Vue 3 component in the PizzaHot frontend (frontend/src) with <script setup lang="ts"> and the Composition API only — never the Options API. Use when adding a view, a reusable base/UI or feature component, or a composable (use...). Covers naming and location, typed defineProps/defineEmits, dumb presentational components, composables vs. local state, translated text and locale-aware formatting (vue-i18n, useFormat), PrimeVue + Tailwind token styling, and useRouter/useRoute. For Pinia stores, see `pinia-store`.
---

# Vue Component Skill

Builds a typed `<script setup>` view, component or composable that follows the project's layering, i18n and styling rules. Paths are relative to `frontend/`.

## Workflow

1. Read `frontend/CLAUDE.md` (Structure, Localization).
2. Pick the kind and location (table below). If it needs server or global state, follow `pinia-store` for that part.
3. Write it from the skeleton; add every user-facing string to both locales (Text section).
4. Register a new view in `src/router/index.ts` with a `name` and `meta.titleKey`, then write the spec: dumb components with `unit-testing`, views with `integration-testing`.

## Location & naming

| Kind | Path | Example |
|---|---|---|
| View (route page, the "ViewModel") | `src/views/<Name>View.vue` | `MenuView.vue` |
| Base component (app-agnostic, dumb) | `src/components/base/Base<Name>.vue` | `BaseCard.vue` |
| Feature component (domain-shaped, dumb) | `src/components/<feature>/<Name>.vue` | `pizza/PizzaCard.vue` |
| Composable / types | `src/composables/<domain>/use<Name>.ts`, `src/types/<domain>.types.ts` | `catalog/usePizzaForm.ts`, `pizza.types.ts` |

- PascalCase, always multi-word. A few unexported types used by one component may stay in its `<script setup>`; the rest go in `src/types/`.
- Only views touch the router, stores, composables and APIs; everything below receives props.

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

- **Bad (Options API, banned):** `export default defineComponent({ props, data(), methods, computed: {}, watch: {}, mounted() })`, `this.x`. **Good:** `defineProps<Props>()`, `ref`, `computed()`, `watch()`, `onMounted()` and plain functions in `<script setup>`.
- Never mutate props; use `defineModel<T>()` for two-way binding, and `defineSlots<...>()` only for scoped or generic slots.
- Named functions need explicit return types; type imports are inline (`import { type Ref, ref } from "vue"`). Import PrimeVue components per file.

## Logic

- State placement, fetching, mutations (`useAction`) and polling follow `pinia-store`. Toasts, navigation and confirm dialogs stay in the view, never in stores.
- Composables: one concern, explicit return type, accept `MaybeRefOrGetter<T>` + `toValue()`, return refs. A component's own UI state is a local `ref`.
- Routing: `useRoute()` / `useRouter()` only; navigate by name (`router.push({ name: "pizza-details", params: { id } })`) and `await` it or attach `.catch(logError("<context>"))`. Keep filters/search/page in `route.query`.

## Text and formatting

English is the source; German has the same keys and placeholders. `npm run lint` fails on raw template text and missing keys; `tests/unit/locales/locales.spec.ts` on unused keys and key or placeholder drift.

| Case | Rule |
|---|---|
| Template text | `const { t } = useI18n()`, then `{{ t("menu.title") }}`, `:label="t('common.cancel')"`. No global `$t`. `aria-label`, `alt`, `title` and sr-only text too. `Base*` text props default to `t()` (`label ?? t("common.quantity.label")`) |
| Keys | `namespace.area.item` in camelCase; one JSON file per namespace, added to a bundle in both locales (core, account or admin — `i18n/load-messages.ts`). Reuse `common.*` |
| Params, plurals, rich text | Named params, never concatenated fragments: `t("orders.moreItems", { count })`. Plurals: `"{count} pizza \| {count} pizzas"` → `t("menu.count", n)`. Links or bold: `<i18n-t keypath="…" tag="p">` with slots |
| Enum labels | Constants hold `labelKey: MessageKey` (`ORDER_STATUS_META`); views call `t(meta.labelKey)`. Never show a raw enum value |
| Validation, toasts, confirms | `helpers.withMessage(() => t("validation.required"), required)` (lazy, so it follows a language switch); callers pass translated text to `showSuccess`, `showError`, `confirmDanger` |
| Server errors, titles | `getErrorMessage(error, i18n)` / `applyServerError`; compare codes with `API_ERROR_CODES`, never text. Routes declare `meta.titleKey` |
| Numbers, prices, dates | `useFormat()` (`formatPrice`, `formatOrderDateTime`, `currencyAffix`, `intlLocale`). Never hard-code `$`, `en-US` or a date pattern; bind `InputNumber`'s `:locale` to `intlLocale` |
| Not translated | Admin-entered content (pizza and ingredient names), `APP_NAME`, native language names in `LOCALE_OPTIONS` |

## Template & styling

- Compose view → feature → base/PrimeVue. Duplicated markup means a missing component; vary layout with slots, not boolean-prop piles. Stable `:key` on `v-for` (never the index), no `v-if` with `v-for`.
- Use PrimeVue for controls, configured via props (`severity`, `size`, `text`, `invalid`) or `pt`.
- Style with Tailwind + `tailwindcss-primeui` tokens only — no hard-coded colors, no `!important`, no `<style>` for what utilities do; dark mode via `dark:` (`.app-dark`). Tokens: `bg-primary` `text-primary-contrast` · `bg-surface-0 dark:bg-surface-900` · `text-color` `text-muted-color` · `bg-emphasis` `bg-highlight` · `border-surface` `rounded-border`.

**Done when:** every new string exists in both locales, and `npm run type-check` and the full `npm test` pass.
