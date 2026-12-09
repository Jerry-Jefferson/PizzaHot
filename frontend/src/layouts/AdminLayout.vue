<script setup lang="ts">
import { storeToRefs } from "pinia";
import Drawer from "primevue/drawer";
import { computed, ref } from "vue";
import { useI18n } from "vue-i18n";
import { useRoute } from "vue-router";

import AdminSidebar from "@/components/layout/AdminSidebar.vue";
import AdminTopbar from "@/components/layout/AdminTopbar.vue";
import { useSignOut } from "@/composables/auth/useSignOut";
import { usePolling } from "@/composables/common/usePolling";
import { useAllOrdersStore } from "@/stores/all-orders";
import { useAuthStore } from "@/stores/auth";
import { useLocaleStore } from "@/stores/locale";
import { PENDING_ORDERS_REFETCH_MS } from "@/utils/constants/order.constants";

const route = useRoute();
const { t } = useI18n();
const { user } = storeToRefs(useAuthStore());
const { signOut } = useSignOut();

const allOrders = useAllOrdersStore();
const { pendingCount: loadedPendingCount } = storeToRefs(allOrders);
const pendingCount = computed(() => loadedPendingCount.value ?? 0);
usePolling(allOrders.fetchPendingCount, () => PENDING_ORDERS_REFETCH_MS, { immediate: true });

const localeStore = useLocaleStore();
const { locale } = storeToRefs(localeStore);

const isDrawerOpen = ref(false);

const currentRouteName = computed(() => (typeof route.name === "string" ? route.name : undefined));
const title = computed(() => t(route.meta.titleKey ?? "nav.admin"));
</script>

<template>
  <div class="min-h-screen bg-background">
    <aside class="fixed inset-y-0 left-0 z-30 hidden w-60 lg:block">
      <AdminSidebar
        :user="user"
        :pending-count="pendingCount"
        :current-route-name="currentRouteName"
        @sign-out="signOut"
      />
    </aside>

    <Drawer
      v-model:visible="isDrawerOpen"
      position="left"
      :show-close-icon="false"
      class="w-60"
      :pt="{
        root: { class: 'border-0 bg-sidebar' },
        header: { class: 'hidden' },
        content: { class: 'p-0' },
      }"
    >
      <AdminSidebar
        :user="user"
        :pending-count="pendingCount"
        :current-route-name="currentRouteName"
        @navigate="isDrawerOpen = false"
        @sign-out="signOut"
      />
    </Drawer>

    <div class="flex min-h-screen flex-col lg:pl-60">
      <AdminTopbar
        :title="title"
        :pending-count="pendingCount"
        :locale="locale"
        :locale-options="localeStore.options"
        @update:locale="localeStore.setLocale"
        @open-menu="isDrawerOpen = true"
      />
      <main class="flex-1 p-4 lg:p-8">
        <slot />
      </main>
    </div>
  </div>
</template>
