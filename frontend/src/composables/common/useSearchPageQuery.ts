import { computed, onWatcherCleanup, type Ref, ref, watch, type WritableComputedRef } from "vue";
import { useRoute, useRouter } from "vue-router";

import { SEARCH_DEBOUNCE_MS } from "@/utils/constants/ui.constants";
import { logError } from "@/utils/logger";
import { firstQueryValue } from "@/utils/route-query";

import { usePageQuery } from "./usePageQuery";

interface SearchPageQuery {
  searchInput: Ref<string>;
  search: Readonly<Ref<string>>;
  page: WritableComputedRef<number>;
  clearSearch: () => void;
}

export function useSearchPageQuery(): SearchPageQuery {
  const route = useRoute();
  const router = useRouter();

  const search = computed(() => firstQueryValue(route.query.search).trim());
  const searchInput = ref(search.value);

  const page = usePageQuery();

  function applySearch(value: string): void {
    const nextSearch = value.trim();
    if (nextSearch === search.value) {
      return;
    }
    router
      .replace({ query: { ...route.query, search: nextSearch || undefined, page: undefined } })
      .catch(logError("Search navigation"));
  }

  watch(searchInput, (value) => {
    const timer = setTimeout(() => {
      applySearch(value);
    }, SEARCH_DEBOUNCE_MS);
    onWatcherCleanup(() => {
      clearTimeout(timer);
    });
  });

  watch(search, (value) => {
    if (value !== searchInput.value.trim()) {
      searchInput.value = value;
    }
  });

  function clearSearch(): void {
    searchInput.value = "";
    applySearch("");
  }

  return { searchInput, search, page, clearSearch };
}
