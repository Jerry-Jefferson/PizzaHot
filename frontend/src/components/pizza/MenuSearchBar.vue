<script setup lang="ts">
import { useI18n } from "vue-i18n";

import BaseInput from "@/components/base/BaseInput.vue";

const { t } = useI18n();

const model = defineModel<string>({ default: "" });
</script>

<template>
  <BaseInput
    v-model="model"
    type="search"
    icon="pi pi-search"
    :placeholder="t('menu.search.placeholder')"
    :aria-label="t('menu.search.label')"
    :class="{ 'border-primary/40': model.trim() }"
  />
</template>
