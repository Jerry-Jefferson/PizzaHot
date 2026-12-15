<script setup lang="ts">
import { useI18n } from "vue-i18n";

import BaseButton from "@/components/base/BaseButton.vue";
import BaseCard from "@/components/base/BaseCard.vue";

interface DangerZoneCardEmits {
  delete: [];
}

const emit = defineEmits<DangerZoneCardEmits>();

const { t } = useI18n();
</script>

<template>
  <BaseCard>
    <div class="flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
      <div class="flex flex-col gap-1">
        <h2 class="text-label font-semibold tracking-wide text-primary uppercase">
          {{ t("profile.dangerZone.title") }}
        </h2>
        <p class="text-sm text-muted-foreground">
          {{ t("profile.dangerZone.description") }}
        </p>
      </div>
      <BaseButton
        variant="danger-outline"
        icon="pi pi-trash"
        :label="t('profile.dangerZone.delete')"
        @click="emit('delete')"
      />
    </div>
  </BaseCard>
</template>
