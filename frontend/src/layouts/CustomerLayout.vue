<script setup lang="ts">
import { storeToRefs } from "pinia";
import { computed, watch } from "vue";
import { useRoute } from "vue-router";

import EmailVerificationBanner from "@/components/auth/EmailVerificationBanner.vue";
import AppFooter from "@/components/layout/AppFooter.vue";
import AppHeader from "@/components/layout/AppHeader.vue";
import { useRefreshSession } from "@/composables/auth/useRefreshSession";
import { useSignOut } from "@/composables/auth/useSignOut";
import { useAuthStore } from "@/stores/auth";
import { useCartStore } from "@/stores/cart";
import { useLocaleStore } from "@/stores/locale";
import { logError } from "@/utils/logger";

const route = useRoute();
const { user, isAuthenticated, isAdmin, isEmailVerified } = storeToRefs(useAuthStore());
const { signOut } = useSignOut();
const { isRefreshing, refreshSession } = useRefreshSession();

const cartStore = useCartStore();
const { itemCount: cartCount } = storeToRefs(cartStore);

const localeStore = useLocaleStore();
const { locale } = storeToRefs(localeStore);

watch(
  () => user.value?.id,
  (userId) => {
    if (userId) {
      cartStore.refreshIfIdle().catch(logError("Cart load"));
    }
  },
  { immediate: true }
);

const currentRouteName = computed(() => (typeof route.name === "string" ? route.name : undefined));
</script>

<template>
  <div class="flex min-h-screen flex-col">
    <AppHeader
      :user="user"
      :cart-count="cartCount"
      :current-route-name="currentRouteName"
      :show-admin-link="isAdmin"
      :locale="locale"
      :locale-options="localeStore.options"
      @update:locale="localeStore.setLocale"
      @sign-out="signOut"
    />
    <EmailVerificationBanner
      v-if="isAuthenticated && !isEmailVerified"
      :loading="isRefreshing()"
      @refresh="refreshSession"
    />
    <main class="mx-auto w-full max-w-6xl flex-1 px-4 py-8">
      <slot />
    </main>
    <AppFooter />
  </div>
</template>
