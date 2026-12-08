<script setup lang="ts">
import { computed } from "vue";
import { useI18n } from "vue-i18n";

import BaseCard from "@/components/base/BaseCard.vue";
import BaseStatTile from "@/components/base/BaseStatTile.vue";
import { useFormat } from "@/composables/common/useFormat";

interface AccountSummaryCardProps {
  totalOrders?: number | null;
  memberSince: string;
}

const { totalOrders = null, memberSince } = defineProps<AccountSummaryCardProps>();

const { t } = useI18n();
const { formatMonthYear } = useFormat();

const totalOrdersLabel = computed(() => totalOrders ?? "—");
</script>

<template>
  <BaseCard>
    <template #header>
      <h2 class="text-section-title">{{ t("profile.summary.title") }}</h2>
    </template>
    <div class="grid gap-4 sm:grid-cols-2">
      <BaseStatTile
        :value="totalOrdersLabel"
        :label="t('profile.summary.totalOrders')"
        data-test="total-orders"
      />
      <BaseStatTile
        :value="formatMonthYear(memberSince)"
        :label="t('profile.summary.memberSince')"
        data-test="member-since"
      />
    </div>
  </BaseCard>
</template>
