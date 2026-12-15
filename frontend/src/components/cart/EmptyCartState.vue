<script setup lang="ts">
import { useI18n } from "vue-i18n";
import { RouterLink } from "vue-router";

import IconCircle from "@/components/icon/IconCircle.vue";
import { ROUTES } from "@/utils/constants/routes.constants";

const { t } = useI18n();
</script>

<template>
  <div class="flex flex-col items-center gap-3 px-4 py-16 text-center" data-test="empty-cart">
    <IconCircle icon="pi pi-shopping-bag" />
    <h2 class="text-label font-bold">{{ t("cart.empty.title") }}</h2>
    <p class="max-w-sm text-muted-foreground">
      {{ t("cart.empty.description") }}
    </p>
    <RouterLink
      :to="{ name: ROUTES.HOME.NAME }"
      class="mt-2 inline-flex h-10 items-center gap-2 rounded-control bg-primary px-4 text-sm font-medium text-primary-foreground transition-colors hover:bg-primary-hover"
    >
      <i class="pi pi-arrow-left text-xs" aria-hidden="true" />
      {{ t("cart.empty.browseMenu") }}
    </RouterLink>
  </div>
</template>
