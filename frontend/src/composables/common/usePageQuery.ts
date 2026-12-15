import { computed, type WritableComputedRef } from "vue";
import { useRoute, useRouter } from "vue-router";

import { logError } from "@/utils/logger";
import { parsePageQuery } from "@/utils/route-query";

export function usePageQuery(): WritableComputedRef<number> {
  const route = useRoute();
  const router = useRouter();

  return computed({
    get: () => parsePageQuery(route.query.page),
    set: (value: number) => {
      router
        .push({ query: { ...route.query, page: value > 1 ? String(value) : undefined } })
        .catch(logError("Page navigation"));
    },
  });
}
