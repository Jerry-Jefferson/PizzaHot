<script setup lang="ts">
import { useI18n } from "vue-i18n";
import { RouterLink } from "vue-router";

import type { MessageKey } from "@/locales/en";
import type { UserSummary } from "@/types/user.types";
import { ROUTES } from "@/utils/constants/routes.constants";

import AdminSidebarUser from "./AdminSidebarUser.vue";
import AppLogo from "./AppLogo.vue";

interface SidebarItem {
  labelKey: MessageKey;
  icon: string;
  routeName: string;
  matches: string[];
  showsPendingCount?: boolean;
}

interface SidebarSection {
  titleKey: MessageKey;
  items: SidebarItem[];
}

interface AdminSidebarProps {
  user: UserSummary | null;
  pendingCount: number;
  currentRouteName?: string;
}

interface AdminSidebarEmits {
  navigate: [];
  signOut: [];
}

const { user, pendingCount, currentRouteName } = defineProps<AdminSidebarProps>();
const emit = defineEmits<AdminSidebarEmits>();

const { t } = useI18n();

const SECTIONS: SidebarSection[] = [
  {
    titleKey: "nav.management",
    items: [
      {
        labelKey: "nav.dashboard",
        icon: "pi pi-th-large",
        routeName: ROUTES.ADMIN.NAME,
        matches: [ROUTES.ADMIN.NAME],
      },
      {
        labelKey: "nav.pizzas",
        icon: "pi pi-box",
        routeName: ROUTES.ADMIN_PIZZAS.NAME,
        matches: [
          ROUTES.ADMIN_PIZZAS.NAME,
          ROUTES.ADMIN_PIZZAS_NEW.NAME,
          ROUTES.ADMIN_PIZZAS_EDIT.NAME,
        ],
      },
      {
        labelKey: "nav.orders",
        icon: "pi pi-receipt",
        routeName: ROUTES.ADMIN_ORDERS.NAME,
        matches: [ROUTES.ADMIN_ORDERS.NAME],
        showsPendingCount: true,
      },
      {
        labelKey: "nav.users",
        icon: "pi pi-users",
        routeName: ROUTES.ADMIN_USERS.NAME,
        matches: [ROUTES.ADMIN_USERS.NAME],
      },
      {
        labelKey: "nav.promocodes",
        icon: "pi pi-tag",
        routeName: ROUTES.ADMIN_PROMOCODES.NAME,
        matches: [ROUTES.ADMIN_PROMOCODES.NAME],
      },
      {
        labelKey: "nav.analytics",
        icon: "pi pi-chart-bar",
        routeName: ROUTES.ADMIN_ANALYTICS.NAME,
        matches: [ROUTES.ADMIN_ANALYTICS.NAME],
      },
    ],
  },
  {
    titleKey: "nav.account",
    items: [
      {
        labelKey: "nav.profile",
        icon: "pi pi-user",
        routeName: ROUTES.ADMIN_PROFILE.NAME,
        matches: [ROUTES.ADMIN_PROFILE.NAME],
      },
    ],
  },
];

const isActive = (item: SidebarItem): boolean =>
  currentRouteName !== undefined && item.matches.includes(currentRouteName);
</script>

<template>
  <div class="theme-sidebar flex h-full flex-col bg-sidebar text-sidebar-foreground">
    <div class="px-5 py-6">
      <RouterLink :to="{ name: ROUTES.ADMIN.NAME }" :aria-label="t('nav.adminHome')">
        <AppLogo inverted />
      </RouterLink>
    </div>

    <nav class="flex flex-1 flex-col gap-6 overflow-y-auto px-3" :aria-label="t('nav.admin')">
      <div v-for="section in SECTIONS" :key="section.titleKey" class="flex flex-col gap-1">
        <p class="px-3 pb-1 text-xs font-medium tracking-wide text-sidebar-muted uppercase">
          {{ t(section.titleKey) }}
        </p>
        <RouterLink
          v-for="item in section.items"
          :key="item.routeName"
          :to="{ name: item.routeName }"
          :aria-current="isActive(item) ? 'page' : undefined"
          :class="[
            'flex items-center gap-3 rounded-xl px-3 py-2.5 text-sm font-medium transition-colors',
            isActive(item)
              ? 'bg-primary text-primary-foreground'
              : 'text-sidebar-muted hover:bg-sidebar-accent hover:text-sidebar-foreground',
          ]"
          @click="emit('navigate')"
        >
          <i :class="item.icon" aria-hidden="true" />
          <span class="flex-1">{{ t(item.labelKey) }}</span>
          <span
            v-if="item.showsPendingCount && pendingCount > 0"
            data-test="pending-count"
            :class="[
              'min-w-5 rounded-full px-1.5 text-center text-xs leading-5 font-semibold',
              isActive(item)
                ? 'bg-primary-foreground/20 text-primary-foreground'
                : 'bg-primary text-primary-foreground',
            ]"
          >
            {{ pendingCount }}
          </span>
        </RouterLink>
      </div>
    </nav>

    <AdminSidebarUser :user="user" @sign-out="emit('signOut')" />
  </div>
</template>
