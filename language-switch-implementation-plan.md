# Language Switch — Implementation Plan

Plan for adding the language switch from the design mockups (`our_menu_language_switch.html`, `sign_in_language_switch.html`, `dashboard_language_switch.html`) to the PizzaHot frontend.

## 1. Goal and scope

- Add one reusable **language switch** dropdown to every layout: the customer header, the auth (sign-in / sign-up) screen and the admin top bar.
- Supported languages right now: **English (EN)** and **German (DE)**. English is the default.
- **The switch does not translate anything yet.** There is no i18n layer in the app. Picking a language only:
  - updates the selected value (trigger label, highlighted row, check mark);
  - remembers the choice in `localStorage`, so it survives reloads and is the same on every layout.
- The design for the future i18n hook-up is described in §9 so this work doesn't have to be redone later.

Out of scope: translations, `vue-i18n`, backend changes, sending the locale to the API, localized formatting of prices and dates.

## 2. What the mockups specify

The same component appears in all three mockups (`data-component-id="dropdown-menu-standard"`).

**Trigger button**
- Globe icon + 2-letter code (`EN`) in semibold + a chevron that turns 180° while the menu is open.
- Light surface button: white background, 1px border, hover tint, focus ring in primary at 30% opacity.
- `aria-haspopup`, `aria-expanded`, `aria-controls` that point at the menu.

**Menu (popup)**
- Aligned to the trigger's right edge, 8px below it, about 208px wide (`w-52`), rounded, bordered, `shadow-lg`.
- Header row: `LANGUAGE`, small uppercase muted label.
- One row per language: native name on the left (`English`, `Italiano` in the mockup → **`Deutsch`** for us), code on the right.
- Active row: soft-primary background, primary-dark text, semibold name and a check icon in primary.
- Separator, then a disabled row: "More languages soon".

**Behaviour** (from the mockups' inline script)
- Click on the trigger toggles the menu. Clicking outside or pressing `Esc` closes it.
- Clicking an option sets it as active, updates the trigger code and closes the menu.

**Placement**
| Mockup | Where the switch sits |
|---|---|
| Our Menu | Customer top navbar, right cluster, **first item**, before Cart / avatar / sign-out |
| Sign in | Top-right corner of the right-hand form panel (a `justify-end` header row above the form) |
| Dashboard | Admin page header, right side, **before** the "pending orders" pill |

## 3. Translating the mockup into project conventions

The mockups are Stitch exports (Tailwind CDN config, Material Symbols, `data-lang-*` vanilla JS). **None of that is ported as-is.** The project uses Vue 3 `<script setup>`, PrimeVue 5, Tailwind v4 with the tokens in `src/assets/styles/tokens.css` / `main.css`, and **PrimeIcons**.

### Icons
| Mockup (Material Symbols) | Project (PrimeIcons) |
|---|---|
| `language` | `pi pi-globe` |
| `expand_more` | `pi pi-chevron-down` (rotated with `rotate-180`) |
| `check` | `pi pi-check` |

### Tokens
| Mockup class | Project class |
|---|---|
| `bg-surface-lowest` | `bg-card` (trigger), `bg-popover` (menu) |
| `border-outline-variant` | `border-border` |
| `hover:bg-surface-low` | `hover:bg-muted` |
| `text-on-surface` | `text-foreground` |
| `text-on-surface-variant` | `text-muted-foreground` |
| `bg-primary-soft text-on-primary-soft` (active row) | `bg-primary/10 text-primary-hover` (same as the active nav link in `AppHeader`) |
| `text-primary` (check) | `text-primary` |
| `focus-visible:ring-primary/30` | `focus-visible:ring-2 focus-visible:ring-ring` (as in `BaseButton`) |
| `rounded-DEFAULT` (trigger) | `rounded-control` |
| `font-label text-label-sm uppercase tracking-wider` (menu header) | `text-table-head` utility |
| `h-9` | `h-10`, to line up with the existing 40px header buttons (Cart, sign-out) |

Dark mode: only tokens are used, so the `.app-dark` theme works without extra classes.

## 4. Architecture

```
types/locale.types.ts           Locale, LocaleOption
utils/constants/locale.constants.ts   SUPPORTED_LOCALES, DEFAULT_LOCALE, LOCALE_OPTIONS, LOCALE_STORAGE_KEY
utils/locale.ts                 isLocale(), readStoredLocale(), writeStoredLocale()
stores/locale.ts                useLocaleStore (global client preference)
components/layout/LanguageSwitch.vue   dumb component: options + v-model
        ▲ v-model:locale
AppHeader.vue / AdminTopbar.vue        pass-through props/emits
        ▲ store
CustomerLayout.vue / AdminLayout.vue / AuthLayout.vue   read and write the store
```

Why these choices:
- **Pinia store** for the selected language: per the `pinia-store` skill, global client state (preferences) belongs in a setup store. All three layouts share it, and the future i18n layer will read from it.
- **Dumb component** for the switch: per the `vue-component` skill, only views/layouts touch stores; `AppHeader` and `AdminTopbar` are already presentational and receive props, so they get `v-model:locale` too.
- **PrimeVue `Menu` in popup mode** for the dropdown, not a hand-written one. It provides outside-click and `Esc` closing, keyboard navigation (arrow keys / Enter / Home / End), focus return to the trigger, and teleports to `body` so the menu isn't clipped by the sticky header or the admin top bar's `backdrop-blur`. Styling goes through `pt` + Tailwind tokens, as with the other PrimeVue controls here.
- **Native language names** (`English`, `Deutsch`) never get translated, so they stay hard-coded even after i18n arrives.

## 5. Files to add

### 5.1 `src/types/locale.types.ts`

```ts
export type Locale = "en" | "de";

export interface LocaleOption {
  value: Locale;
  label: string;
  code: string;
}
```

### 5.2 `src/utils/constants/locale.constants.ts`

```ts
import type { Locale, LocaleOption } from "@/types/locale.types";

export const SUPPORTED_LOCALES = ["en", "de"] as const satisfies readonly Locale[];

export const DEFAULT_LOCALE: Locale = "en";

export const LOCALE_STORAGE_KEY = "pizzahot.locale";

export const LOCALE_OPTIONS: readonly LocaleOption[] = [
  { value: "en", label: "English", code: "EN" },
  { value: "de", label: "Deutsch", code: "DE" },
];

export const MORE_LANGUAGES_LABEL = "More languages soon";
```

### 5.3 `src/utils/locale.ts`

`localStorage` can throw (private mode, blocked storage), so access is wrapped and errors are logged with `logError` instead of breaking the header.

```ts
import type { Locale } from "@/types/locale.types";
import {
  DEFAULT_LOCALE,
  LOCALE_STORAGE_KEY,
  SUPPORTED_LOCALES,
} from "@/utils/constants/locale.constants";
import { logError } from "@/utils/logger";

export function isLocale(value: unknown): value is Locale {
  return typeof value === "string" && (SUPPORTED_LOCALES as readonly string[]).includes(value);
}

export function readStoredLocale(): Locale {
  try {
    const stored = localStorage.getItem(LOCALE_STORAGE_KEY);
    return isLocale(stored) ? stored : DEFAULT_LOCALE;
  } catch (error) {
    logError("Locale read")(error);
    return DEFAULT_LOCALE;
  }
}

export function writeStoredLocale(locale: Locale): void {
  try {
    localStorage.setItem(LOCALE_STORAGE_KEY, locale);
  } catch (error) {
    logError("Locale write")(error);
  }
}
```

No browser-language detection (`navigator.language`) for now: with no translations, a German browser would see `DE` in the trigger while the UI is English. Add detection together with the translations (§9).

### 5.4 `src/stores/locale.ts`

```ts
import { acceptHMRUpdate, defineStore } from "pinia";
import { computed, ref } from "vue";

import type { Locale, LocaleOption } from "@/types/locale.types";
import { LOCALE_OPTIONS } from "@/utils/constants/locale.constants";
import { readStoredLocale, writeStoredLocale } from "@/utils/locale";

export const useLocaleStore = defineStore("locale", () => {
  const locale = ref<Locale>(readStoredLocale());

  const options = computed<readonly LocaleOption[]>(() => LOCALE_OPTIONS);

  function setLocale(next: Locale): void {
    if (next === locale.value) {
      return;
    }
    locale.value = next;
    writeStoredLocale(next);
  }

  return { locale, options, setLocale };
});

if (import.meta.hot) {
  import.meta.hot.accept(acceptHMRUpdate(useLocaleStore, import.meta.hot));
}
```

- **Not registered in `registerStoreReset`**: the language is a device preference, not user data, so it must survive sign-out, 401s and user switches. Not added to `tests/unit/stores/all-stores-reset.spec.ts` either (that spec covers server stores only; `auth` isn't there for the same reason).
- No cross-store imports.

### 5.5 `src/components/layout/LanguageSwitch.vue`

A dumb component with `options` + `v-model`. Sketch (final markup must pass `npm run lint:fix` and `npm run type-check`):

```vue
<script setup lang="ts">
import Menu from "primevue/menu";
import type { MenuItem } from "primevue/menuitem";
import { computed, ref, useId, useTemplateRef } from "vue";

import type { Locale, LocaleOption } from "@/types/locale.types";
import { MORE_LANGUAGES_LABEL } from "@/utils/constants/locale.constants";

interface LanguageSwitchProps {
  options: readonly LocaleOption[];
}

const { options } = defineProps<LanguageSwitchProps>();
const locale = defineModel<Locale>({ required: true });

const menu = useTemplateRef<InstanceType<typeof Menu>>("menu");
const menuId = useId();
const isOpen = ref(false);

const currentCode = computed(
  () => options.find((option) => option.value === locale.value)?.code ?? locale.value.toUpperCase()
);

const items = computed<MenuItem[]>(() => [
  {
    label: "Language",
    items: [
      ...options.map((option) => ({
        key: option.value,
        label: option.label,
        code: option.code,
        active: option.value === locale.value,
        command: (): void => {
          locale.value = option.value;
        },
      })),
      { separator: true },
      { key: "more", label: MORE_LANGUAGES_LABEL, disabled: true },
    ],
  },
]);

function toggle(event: MouseEvent): void {
  menu.value?.toggle(event);
}
</script>

<template>
  <div class="relative inline-block" data-test="language-switch">
    <button
      type="button"
      aria-haspopup="menu"
      :aria-expanded="isOpen"
      :aria-controls="menuId"
      :aria-label="`Language: ${currentCode}`"
      data-test="language-trigger"
      class="inline-flex h-10 cursor-pointer items-center gap-1.5 rounded-control border border-border bg-card px-3 text-foreground transition-colors hover:bg-muted focus-visible:ring-2 focus-visible:ring-ring focus-visible:outline-none"
      @click="toggle"
    >
      <i class="pi pi-globe text-muted-foreground" aria-hidden="true" />
      <span class="text-sm font-semibold" data-test="language-code">{{ currentCode }}</span>
      <i
        :class="['pi pi-chevron-down text-xs text-muted-foreground transition-transform', { 'rotate-180': isOpen }]"
        aria-hidden="true"
      />
    </button>

    <Menu
      :id="menuId"
      ref="menu"
      :model="items"
      popup
      :pt="{
        root: { class: 'mt-2 w-52 rounded-lg border border-border bg-popover py-1.5 shadow-lg' },
        submenuLabel: { class: 'px-3 py-1.5 text-table-head' },
        separator: { class: 'my-1 border-t border-border' },
      }"
      @show="isOpen = true"
      @hide="isOpen = false"
    >
      <template #item="{ item, props: itemProps }">
        <a
          v-bind="itemProps.action"
          :aria-current="item.active ? 'true' : undefined"
          :data-test="`language-option-${String(item.key)}`"
          :class="[
            'flex items-center justify-between px-3 py-2 text-sm',
            item.disabled
              ? 'cursor-default text-xs text-muted-foreground'
              : item.active
                ? 'cursor-pointer bg-primary/10 font-semibold text-primary-hover'
                : 'cursor-pointer text-foreground hover:bg-muted',
          ]"
        >
          <span>{{ item.label }}</span>
          <span v-if="item.code" class="flex items-center gap-1.5">
            <span :class="['text-xs font-semibold', { 'text-muted-foreground': !item.active }]">
              {{ item.code }}
            </span>
            <i v-if="item.active" class="pi pi-check text-sm text-primary" aria-hidden="true" />
          </span>
        </a>
      </template>
    </Menu>
  </div>
</template>
```

Notes for the implementer:
- Check the exact PrimeVue 5 `pt` section names for `Menu` (`root`, `list`, `submenuLabel`, `item`, `itemContent`, `separator`) against the installed version and keep the PrimeVue default focus outline for the keyboard-focused item (`p-focus`), or map it to `bg-muted`.
- Right alignment: PrimeVue positions the popup under the trigger's left edge. If the menu overflows to the right (it sits at the right edge in all three layouts), align it via `appendTo="self"` + `absolute right-0` in `pt.root`, or let PrimeVue's viewport flip handle it — verify in the browser at 360px, 768px and 1280px.
- Extra typing for custom keys (`code`, `active`) on `MenuItem`: either extend the type locally or read them through `item.code as string | undefined`. Don't use `any`.
- No comments in the component (repo rule).

## 6. Files to change

### 6.1 Customer — `components/layout/AppHeader.vue` + `layouts/CustomerLayout.vue`

`AppHeader`
- New model `const locale = defineModel<Locale>("locale", { required: true });` and prop `localeOptions: readonly LocaleOption[]`.
- Render `<LanguageSwitch v-model="locale" :options="localeOptions" />` as the **first child** of the right cluster (`div.ml-auto.flex.items-center.gap-2`), before the Admin panel link and Cart, matching the mockup.
- Optional, matching the mockup: a `w-px h-5 bg-border` divider between Cart and the avatar.
- Visible at every breakpoint (the trigger is compact). Check that nothing overflows at 360px; if it does, hide the code label below `sm` (`hidden sm:inline`) and keep the globe.

`CustomerLayout`
```ts
const localeStore = useLocaleStore();
const { locale, options: localeOptions } = storeToRefs(localeStore);
```
```vue
<AppHeader … :locale="locale" :locale-options="localeOptions" @update:locale="localeStore.setLocale" />
```
(Go through `setLocale` rather than `v-model` on the store ref so that persisting stays in one place.)

### 6.2 Auth — `layouts/AuthLayout.vue`

- The sign-in mockup places the switch top-right of the form panel. Restructure `<main>`:
  - `main` → `flex flex-1 flex-col bg-background px-4 py-6 lg:px-12 lg:py-12`;
  - first row: `<header class="flex justify-end"><LanguageSwitch … /></header>`;
  - then the existing centred `div.w-full.max-w-md` wrapped in `flex flex-1 items-center justify-center`;
  - the mockup adds a bottom spacer the same height as the header (`h-10`) so the form stays vertically centred — copy that on `lg`.
- `AuthLayout` reads `useLocaleStore()` directly (it is a layout, like the other two).
- Applies to both `SignInView` and `SignUpView` automatically; the views don't change.
- Mobile: the switch stays at the top of the form panel, under the dark logo bar.

### 6.3 Admin — `components/layout/AdminTopbar.vue` + `layouts/AdminLayout.vue`

`AdminTopbar`
- Same `locale` model + `localeOptions` prop as `AppHeader`.
- Place `<LanguageSwitch>` after the `h1` (which is `flex-1`) and **before** the pending pill, wrapped with the pill in `div.flex.items-center.gap-3`, matching the dashboard mockup.
- The top bar is `sticky z-20` with `backdrop-blur`; the teleported popup avoids clipping — confirm the popup's z-index is above the top bar and the mobile `Drawer`.

`AdminLayout`
- Same wiring as `CustomerLayout` (store → props, `@update:locale="localeStore.setLocale"`).
- Covers every admin page (Dashboard, Pizzas, Pizza form, Orders, Users, Promo codes, Analytics, Profile) because they all render inside `AdminTopbar`.

### 6.4 No change

- `index.html` keeps `<html lang="en">`. Setting `lang="de"` while every string is still English would make screen readers read English text with German pronunciation. Updating `document.documentElement.lang` belongs to the i18n phase (§9).
- No backend, router, or API changes.

## 7. Accessibility checklist

- Trigger: real `<button type="button">`, `aria-haspopup="menu"`, `aria-expanded` bound to the open state, `aria-controls` = menu id, accessible name `Language: EN`.
- Menu: PrimeVue `Menu` gives `role="menu"` / `role="menuitem"`, roving focus with arrow keys, `Enter`/`Space` to select, `Esc` to close and focus return to the trigger.
- Active item: exposed with `aria-current="true"` plus the visible check; colour is not the only signal (bold + check icon).
- "More languages soon": `disabled` → `aria-disabled="true"`, skipped by keyboard selection, not clickable.
- Icons are `aria-hidden="true"`.
- Contrast: `text-primary-hover` on `bg-primary/10` is already used for the active nav link — reuse, don't invent a new pair.
- Visible focus ring on the trigger (`ring-ring`).

## 8. Tests (Vitest, mirroring `src/`)

Follow the `unit-testing` / `integration-testing` skills (AAA, deterministic, mock only at boundaries).

**New**
- `tests/unit/utils/locale.spec.ts`
  - `isLocale` accepts `en`/`de`, rejects `it`, `""`, `null`, numbers.
  - `readStoredLocale` returns the stored value, falls back to `en` for missing/invalid values, and falls back + logs when `localStorage.getItem` throws.
  - `writeStoredLocale` writes the key, logs (doesn't throw) when `setItem` throws.
- `tests/unit/stores/locale.spec.ts`
  - initial value comes from storage; default `en`;
  - `setLocale("de")` updates state and persists; setting the same value doesn't write again;
  - `$reset`-free by design: `resetAllStores()` leaves the locale untouched.
- `tests/unit/components/layout/LanguageSwitch.spec.ts`
  - trigger shows the code of the current model value (`EN`, then `DE` after re-render with `de`);
  - click opens the menu, `aria-expanded` flips, chevron gets `rotate-180`;
  - menu lists `English`, `Deutsch` and a disabled "More languages soon";
  - active option has the check icon and `aria-current`; the other one doesn't;
  - clicking `Deutsch` emits `update:modelValue` with `"de"` and closes the menu;
  - clicking the disabled row emits nothing;
  - `Esc` closes the menu.
  Mount with `PrimeVue` plugin and `attachTo: document.body` (the popup teleports).

**Update**
- `tests/unit/components/layout/AppHeader.spec.ts` — renders the switch with the passed locale; forwards `update:locale`.
- `tests/unit/components/layout/AdminTopbar.spec.ts` — same, plus the switch comes before the pending pill.
- `tests/unit/layouts/CustomerLayout.spec.ts` and `tests/unit/layouts/AdminLayout.spec.ts` — selecting a language calls `setLocale` and the choice is shared through the store.
- New `tests/unit/layouts/AuthLayout.spec.ts` (none exists yet) — the switch renders in the form panel and updates the store.

## 9. Future: connecting real translations

When translations are added, nothing in the UI component changes:
1. Add `vue-i18n` with `en` / `de` message files under `src/locales/`.
2. In `main.ts`, create the i18n instance with `locale: readStoredLocale()`.
3. In `useLocaleStore`, `watch(locale, (value) => { i18n.global.locale.value = value; document.documentElement.lang = value; }, { immediate: true })`.
4. Optionally add browser-language detection as the fallback in `readStoredLocale`.
5. Replace hard-coded strings ("Language", "More languages soon", nav labels, …) with `t()` keys; native language names stay as they are.
6. Possibly send `Accept-Language` from `services/interceptors.ts` for server-side messages and e-mails.

## 10. Implementation order

1. `types/locale.types.ts`, `utils/constants/locale.constants.ts`, `utils/locale.ts` + `locale.spec.ts`.
2. `stores/locale.ts` + `locale.spec.ts`.
3. `components/layout/LanguageSwitch.vue` + spec; check it visually against the mockups (light and `.app-dark`).
4. Customer: `AppHeader` + `CustomerLayout` + spec updates.
5. Admin: `AdminTopbar` + `AdminLayout` + spec updates.
6. Auth: `AuthLayout` restructure + new spec.
7. Manual pass: 360 / 768 / 1280px widths, keyboard-only, dark mode, reload keeps the choice, sign-out keeps the choice, choice is shared between `/sign-in`, `/` and `/admin`.
8. `npm run lint`, `npm run type-check`, `npm test`, `npm run build` from `frontend/`.

**Done when:** all three layouts show the switch, EN/DE can be picked with mouse and keyboard, the choice persists across reloads, layouts and sign-out, and CI (`frontend-ci.yml`) is green.

## 11. Components where the switch must be implemented

| # | Component | File | Placement | Pages covered |
|---|---|---|---|---|
| 1 | **LanguageSwitch** (new) | `src/components/layout/LanguageSwitch.vue` | The reusable switch itself | — |
| 2 | **AppHeader** | `src/components/layout/AppHeader.vue` | Right cluster, first item, before Admin panel / Cart / avatar / sign-out | Menu, Pizza details, Cart, Checkout, My orders, Order details, Profile, Not found |
| 3 | **CustomerLayout** | `src/layouts/CustomerLayout.vue` | Connects `useLocaleStore` to `AppHeader` | same as AppHeader |
| 4 | **AuthLayout** | `src/layouts/AuthLayout.vue` | Top-right header row of the form panel | Sign in, Sign up |
| 5 | **AdminTopbar** | `src/components/layout/AdminTopbar.vue` | Right side, before the pending-orders pill | All admin pages |
| 6 | **AdminLayout** | `src/layouts/AdminLayout.vue` | Connects `useLocaleStore` to `AdminTopbar` | Dashboard, Pizzas, Pizza form, Orders, Users, Promo codes, Analytics, Admin profile |

Supporting (non-component) files: `src/types/locale.types.ts`, `src/utils/constants/locale.constants.ts`, `src/utils/locale.ts`, `src/stores/locale.ts`.
