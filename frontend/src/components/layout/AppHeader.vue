<script setup lang="ts">
import Drawer from "primevue/drawer";
import { computed, ref } from "vue";
import { useI18n } from "vue-i18n";
import { RouterLink } from "vue-router";

import BaseAvatar from "@/components/base/BaseAvatar.vue";
import type { MessageKey } from "@/locales/en";
import type { Locale, LocaleOption } from "@/types/locale.types";
import type { UserSummary } from "@/types/user.types";
import { ROUTES } from "@/utils/constants/routes.constants";
import { APP_NAME } from "@/utils/constants/ui.constants";
import { toMediaUrl } from "@/utils/media";

import AppLogo from "./AppLogo.vue";
import LanguageSwitch from "./LanguageSwitch.vue";

interface NavItem {
  labelKey: MessageKey;
  routeName: string;
  matches: string[];
}

interface AppHeaderProps {
  user: UserSummary | null;
  cartCount: number;
  currentRouteName?: string;
  showAdminLink?: boolean;
  localeOptions: readonly LocaleOption[];
}

interface AppHeaderEmits {
  signOut: [];
}

const { user, cartCount, currentRouteName, showAdminLink, localeOptions } =
  defineProps<AppHeaderProps>();
const emit = defineEmits<AppHeaderEmits>();
const locale = defineModel<Locale>("locale", { required: true });

const { t } = useI18n();

const NAV_ITEMS: NavItem[] = [
  {
    labelKey: "nav.menu",
    routeName: ROUTES.HOME.NAME,
    matches: [ROUTES.HOME.NAME, ROUTES.PIZZA_DETAILS.NAME],
  },
  {
    labelKey: "nav.orders",
    routeName: ROUTES.MY_ORDERS.NAME,
    matches: [ROUTES.MY_ORDERS.NAME, ROUTES.MY_ORDERS_DETAILS.NAME],
  },
  { labelKey: "nav.profile", routeName: ROUTES.PROFILE.NAME, matches: [ROUTES.PROFILE.NAME] },
];

const CART_ROUTES: readonly string[] = [ROUTES.CART.NAME, ROUTES.CHECKOUT.NAME];

const isDrawerOpen = ref(false);

const isActive = (item: NavItem): boolean =>
  currentRouteName !== undefined && item.matches.includes(currentRouteName);

const isCartHighlighted = computed(
  () => cartCount > 0 || (currentRouteName !== undefined && CART_ROUTES.includes(currentRouteName))
);

const cartLabel = computed(() => t("nav.cartStatus", cartCount));
</script>

<template>
  <header class="sticky top-0 z-30 border-b border-border bg-card">
    <div class="mx-auto flex h-16 max-w-6xl items-center gap-3 px-4">
      <button
        type="button"
        class="flex size-10 cursor-pointer items-center justify-center rounded-lg text-foreground hover:bg-muted md:hidden"
        :aria-label="t('nav.openNavigation')"
        @click="isDrawerOpen = true"
      >
        <i class="pi pi-bars" aria-hidden="true" />
      </button>

      <RouterLink
        :to="{ name: ROUTES.HOME.NAME }"
        :aria-label="t('nav.home', { appName: APP_NAME })"
      >
        <AppLogo />
      </RouterLink>

      <nav class="hidden flex-1 justify-center gap-1 md:flex" :aria-label="t('nav.main')">
        <RouterLink
          v-for="item in NAV_ITEMS"
          :key="item.routeName"
          :to="{ name: item.routeName }"
          :aria-current="isActive(item) ? 'page' : undefined"
          :class="[
            'rounded-lg px-4 py-2 text-sm font-medium transition-colors',
            isActive(item)
              ? 'bg-primary/10 text-primary-hover'
              : 'text-muted-foreground hover:text-foreground',
          ]"
        >
          {{ t(item.labelKey) }}
        </RouterLink>
      </nav>

      <div class="ml-auto flex items-center gap-2">
        <LanguageSwitch v-model="locale" :options="localeOptions" />
        <RouterLink
          v-if="showAdminLink"
          :to="{ name: ROUTES.ADMIN.NAME }"
          data-test="admin-panel-link"
          class="hidden h-10 items-center gap-2 rounded-control px-3 text-sm font-medium text-foreground hover:bg-muted md:inline-flex"
        >
          <i class="pi pi-objects-column" aria-hidden="true" />
          {{ t("nav.adminPanel") }}
        </RouterLink>
        <RouterLink
          :to="{ name: ROUTES.CART.NAME }"
          :aria-label="cartLabel"
          data-test="cart-button"
          :data-highlighted="isCartHighlighted"
          :class="[
            'inline-flex h-10 items-center gap-2 rounded-control px-3 text-sm font-medium transition-colors',
            isCartHighlighted
              ? 'bg-primary text-primary-foreground hover:bg-primary-hover'
              : 'text-foreground hover:bg-muted',
          ]"
        >
          <i class="pi pi-shopping-cart" aria-hidden="true" />
          <span class="hidden sm:inline">{{ t("nav.cart") }}</span>
          <span
            v-if="cartCount > 0"
            data-test="cart-count"
            :class="[
              'min-w-5 rounded-full px-1.5 text-center text-xs leading-5 font-semibold',
              isCartHighlighted
                ? 'bg-primary-foreground/20 text-primary-foreground'
                : 'bg-primary text-primary-foreground',
            ]"
          >
            {{ cartCount }}
          </span>
        </RouterLink>

        <template v-if="user">
          <BaseAvatar
            :name="user.name"
            :surname="user.surname"
            :email="user.email"
            :src="user.image ? toMediaUrl(user.image) : null"
            size="sm"
          />
          <button
            type="button"
            class="flex size-10 cursor-pointer items-center justify-center rounded-lg text-muted-foreground hover:bg-muted hover:text-foreground"
            :aria-label="t('nav.signOut')"
            @click="emit('signOut')"
          >
            <i class="pi pi-sign-out" aria-hidden="true" />
          </button>
        </template>
        <RouterLink
          v-else
          :to="{ name: ROUTES.SIGN_IN.NAME }"
          class="inline-flex h-10 items-center rounded-control px-3 text-sm font-medium text-primary hover:bg-primary/10"
        >
          {{ t("nav.signIn") }}
        </RouterLink>
      </div>
    </div>

    <Drawer v-model:visible="isDrawerOpen" :header="t('nav.menu')" position="left" class="w-72">
      <nav class="flex flex-col gap-1" :aria-label="t('nav.main')">
        <RouterLink
          v-for="item in NAV_ITEMS"
          :key="item.routeName"
          :to="{ name: item.routeName }"
          :aria-current="isActive(item) ? 'page' : undefined"
          :class="[
            'rounded-lg px-4 py-3 text-sm font-medium',
            isActive(item) ? 'bg-primary/10 text-primary-hover' : 'text-foreground hover:bg-muted',
          ]"
          @click="isDrawerOpen = false"
        >
          {{ t(item.labelKey) }}
        </RouterLink>
        <RouterLink
          v-if="showAdminLink"
          :to="{ name: ROUTES.ADMIN.NAME }"
          class="flex items-center gap-2 rounded-lg px-4 py-3 text-sm font-medium text-foreground hover:bg-muted"
          @click="isDrawerOpen = false"
        >
          <i class="pi pi-objects-column" aria-hidden="true" />
          {{ t("nav.adminPanel") }}
        </RouterLink>
      </nav>
    </Drawer>
  </header>
</template>
