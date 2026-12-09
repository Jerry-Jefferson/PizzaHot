<script setup lang="ts">
import { computed } from "vue";
import { useI18n } from "vue-i18n";

import type { MessageKey } from "@/locales/en";

import AuthHeroPanel from "./AuthHeroPanel.vue";

const CHIP_KEYS: MessageKey[] = [
  "auth.hero.signIn.chips.woodFired",
  "auth.hero.signIn.chips.organic",
  "auth.hero.signIn.chips.fastDelivery",
];

const { t } = useI18n();

const chips = computed(() => CHIP_KEYS.map((key) => t(key)));
</script>

<template>
  <AuthHeroPanel
    :headline="t('auth.hero.signIn.headline')"
    :subtitle="t('auth.hero.signIn.subtitle')"
    :chips="chips"
  >
    <template #footnote>{{ t("auth.hero.signIn.footnote") }}</template>
  </AuthHeroPanel>
</template>
