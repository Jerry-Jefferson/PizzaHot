<script setup lang="ts">
import { storeToRefs } from "pinia";
import DatePicker from "primevue/datepicker";
import { computed, watch } from "vue";
import { useI18n } from "vue-i18n";

import AboveAverageCustomersCard from "@/components/admin/AboveAverageCustomersCard.vue";
import AdminPageHeader from "@/components/admin/AdminPageHeader.vue";
import MostPopularPizzaCard from "@/components/admin/MostPopularPizzaCard.vue";
import { useAnalyticsMonth } from "@/composables/analytics/useAnalyticsMonth";
import { useFormat } from "@/composables/common/useFormat";
import { useLoadState } from "@/composables/common/useLoadState";
import { useAnalyticsStore } from "@/stores/analytics";
import type { DatePickerValue } from "@/types/ui.types";
import { toSingleDate } from "@/utils/format";
import { logError } from "@/utils/logger";
import { startOfMonth } from "@/utils/route-query";

const { formatMonthYear } = useFormat();

const { t } = useI18n();

const { month, monthNumber, year, latestMonth } = useAnalyticsMonth();

const analytics = useAnalyticsStore();
const {
  popularPizza,
  isPopularPizzaLoading,
  popularPizzaError,
  highestChecks,
  isHighestChecksLoading,
  highestChecksError,
} = storeToRefs(analytics);

const periodLabel = computed(() => formatMonthYear(month.value));
const customers = computed(() => highestChecks.value ?? []);
const { isPending: isHighestChecksPending } = useLoadState({
  data: highestChecks,
  isLoading: isHighestChecksLoading,
  error: highestChecksError,
});

function loadPopularPizza(): Promise<void> {
  return analytics.fetchPopularPizza(monthNumber.value, year.value);
}

watch([monthNumber, year], loadPopularPizza, { immediate: true });
analytics.fetchHighestChecks().catch(logError("Highest checks load"));

function selectMonth(value: DatePickerValue): void {
  const date = toSingleDate(value);
  if (date) {
    month.value = startOfMonth(date);
  }
}
</script>

<template>
  <section class="flex flex-col gap-6">
    <AdminPageHeader :title="t('admin.analytics.title')" :subtitle="t('admin.analytics.subtitle')">
      <template #actions>
        <DatePicker
          :model-value="month"
          view="month"
          date-format="MM yy"
          :max-date="latestMonth"
          show-icon
          icon-display="input"
          input-id="analytics-month"
          :aria-label="t('admin.analytics.chooseMonth')"
          class="w-48"
          data-test="analytics-month"
          @update:model-value="selectMonth"
        />
      </template>
    </AdminPageHeader>

    <div class="grid items-start gap-6 lg:grid-cols-[2fr_3fr]">
      <MostPopularPizzaCard
        :pizza="popularPizza"
        :period-label="periodLabel"
        :loading="isPopularPizzaLoading"
        :error="popularPizzaError !== null"
        @retry="loadPopularPizza"
      />
      <AboveAverageCustomersCard
        :customers="customers"
        :loading="isHighestChecksPending"
        :error="highestChecksError !== null"
        @retry="analytics.fetchHighestChecks"
      />
    </div>
  </section>
</template>
