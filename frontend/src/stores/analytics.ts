import { acceptHMRUpdate, defineStore } from "pinia";
import { ref } from "vue";

import { getHighestChecks, getPopularPizza } from "@/services/api/analytics";
import type { MostOrderedPizza, UserAboveAverageCheck } from "@/types/analytics.types";

import { registerStoreReset } from "./reset-stores";

interface AnalyticsPeriod {
  month: number;
  year: number;
}

export const useAnalyticsStore = defineStore("analytics", () => {
  const popularPizza = ref<MostOrderedPizza | null>(null);
  const isPopularPizzaLoading = ref(false);
  const popularPizzaError = ref<unknown>(null);
  const highestChecks = ref<UserAboveAverageCheck[] | null>(null);
  const isHighestChecksLoading = ref(false);
  const highestChecksError = ref<unknown>(null);

  let latestPeriod: AnalyticsPeriod | null = null;

  async function fetchPopularPizza(month: number, year: number): Promise<void> {
    const period: AnalyticsPeriod = { month, year };
    latestPeriod = period;
    // Months can be switched faster than responses arrive; only the latest request may write state.
    const isLatest = (): boolean => period === latestPeriod;
    isPopularPizzaLoading.value = true;
    popularPizzaError.value = null;
    try {
      const result = await getPopularPizza(month, year);
      if (isLatest()) {
        popularPizza.value = result;
      }
    } catch (error) {
      if (isLatest()) {
        popularPizzaError.value = error;
      }
    } finally {
      if (isLatest()) {
        isPopularPizzaLoading.value = false;
      }
    }
  }

  async function fetchHighestChecks(): Promise<void> {
    isHighestChecksLoading.value = true;
    highestChecksError.value = null;
    try {
      highestChecks.value = await getHighestChecks();
    } catch (error) {
      highestChecksError.value = error;
    } finally {
      isHighestChecksLoading.value = false;
    }
  }

  function $reset(): void {
    latestPeriod = null;
    popularPizza.value = null;
    isPopularPizzaLoading.value = false;
    popularPizzaError.value = null;
    highestChecks.value = null;
    isHighestChecksLoading.value = false;
    highestChecksError.value = null;
  }

  registerStoreReset("analytics", $reset);

  return {
    popularPizza,
    isPopularPizzaLoading,
    popularPizzaError,
    highestChecks,
    isHighestChecksLoading,
    highestChecksError,
    fetchPopularPizza,
    fetchHighestChecks,
    $reset,
  };
});

if (import.meta.hot) {
  import.meta.hot.accept(acceptHMRUpdate(useAnalyticsStore, import.meta.hot));
}
