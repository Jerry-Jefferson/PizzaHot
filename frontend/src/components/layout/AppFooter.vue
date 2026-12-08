<script setup lang="ts">
import { useI18n } from "vue-i18n";

import { APP_NAME } from "@/utils/constants/ui.constants";

import AppLogo from "./AppLogo.vue";

const { t } = useI18n();
const year = new Date().getFullYear();
</script>

<template>
  <footer class="border-t border-border bg-card">
    <div
      class="mx-auto flex max-w-6xl flex-col items-center justify-between gap-3 px-4 py-6 sm:flex-row"
    >
      <AppLogo class="scale-90" />
      <p class="text-caption">{{ t("common.copyright", { year, appName: APP_NAME }) }}</p>
    </div>
  </footer>
</template>
