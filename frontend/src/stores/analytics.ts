import { acceptHMRUpdate, defineStore } from "pinia";
import { ref } from "vue";

import { getHighestChecks, getPopularPizza } from "@/services/api/analytics";
import type { MostOrderedPizza, UserAboveAverageCheck } from "@/types/analytics.types";

import { createLatestRequest } from "./helpers/latest-request";
import { registerStoreReset } from "./helpers/reset-stores";

export const useAnalyticsStore = defineStore("analytics", () => {
  const popularPizza = ref<MostOrderedPizza | null>(null);
  const isPopularPizzaLoading = ref(false);
  const popularPizzaError = ref<unknown>(null);
  const highestChecks = ref<UserAboveAverageCheck[] | null>(null);
  const isHighestChecksLoading = ref(false);
  const highestChecksError = ref<unknown>(null);

  const popularPizzaRequest = createLatestRequest({
    isLoading: isPopularPizzaLoading,
    error: popularPizzaError,
  });
  const highestChecksRequest = createLatestRequest({
    isLoading: isHighestChecksLoading,
    error: highestChecksError,
  });
  let popularPizzaPeriodKey: string | null = null;

  function fetchPopularPizza(month: number, year: number): Promise<void> {
    const periodKey = `${String(year)}-${String(month)}`;
    if (popularPizzaPeriodKey !== periodKey) {
      popularPizza.value = null;
      popularPizzaPeriodKey = periodKey;
    }
    return popularPizzaRequest.run(
      () => getPopularPizza(month, year),
      (result) => {
        popularPizza.value = result;
      }
    );
  }

  function fetchHighestChecks(): Promise<void> {
    return highestChecksRequest.run(getHighestChecks, (result) => {
      highestChecks.value = result;
    });
  }

  function $reset(): void {
    popularPizzaRequest.cancel();
    highestChecksRequest.cancel();
    popularPizzaPeriodKey = null;
    popularPizza.value = null;
    popularPizzaError.value = null;
    highestChecks.value = null;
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
