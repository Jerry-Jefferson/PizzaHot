<script setup lang="ts">
import { useI18n } from "vue-i18n";

import type { MessageKey } from "@/locales/en";

import AuthHeroPanel from "./AuthHeroPanel.vue";

const BENEFIT_KEYS: MessageKey[] = [
  "auth.hero.signUp.benefits.order",
  "auth.hero.signUp.benefits.track",
  "auth.hero.signUp.benefits.promo",
];

const { t } = useI18n();
</script>

<template>
  <AuthHeroPanel
    :headline="t('auth.hero.signUp.headline')"
    :subtitle="t('auth.hero.signUp.subtitle')"
  >
    <ul class="flex flex-col gap-3" :aria-label="t('auth.hero.signUp.benefitsLabel')">
      <li
        v-for="benefitKey in BENEFIT_KEYS"
        :key="benefitKey"
        class="flex items-center gap-3 text-sm text-sidebar-foreground"
      >
        <span
          class="flex size-6 shrink-0 items-center justify-center rounded-full bg-primary/20 text-primary"
          aria-hidden="true"
        >
          <i class="pi pi-check text-xs" />
        </span>
        {{ t(benefitKey) }}
      </li>
    </ul>
  </AuthHeroPanel>
</template>
