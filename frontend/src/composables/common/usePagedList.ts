import { computed, type ComputedRef, type MaybeRefOrGetter, toValue, watch } from "vue";

import type { Paginated } from "@/types/pagination.types";

import { type LoadState, useLoadState } from "./useLoadState";

interface PagedListSource<TItem, TQuery> {
  query: () => TQuery;
  fetch: (query: TQuery) => Promise<void>;
  page: MaybeRefOrGetter<Paginated<TItem> | null>;
  isLoading: MaybeRefOrGetter<boolean>;
  error: MaybeRefOrGetter<unknown>;
}

interface PagedList<TItem> extends LoadState {
  rows: ComputedRef<TItem[]>;
  total: ComputedRef<number>;
  totalPages: ComputedRef<number>;
  isEmpty: ComputedRef<boolean>;
  reload: () => Promise<void>;
}

export function usePagedList<TItem, TQuery>({
  query,
  fetch,
  page,
  isLoading,
  error,
}: PagedListSource<TItem, TQuery>): PagedList<TItem> {
  function reload(): Promise<void> {
    return fetch(query());
  }

  watch(query, reload, { immediate: true });

  const { isPending, isLoaded, hasLoadError } = useLoadState({ data: page, isLoading, error });

  const rows = computed(() => toValue(page)?.data ?? []);
  const total = computed(() => toValue(page)?.total ?? 0);
  const totalPages = computed(() => toValue(page)?.totalPages ?? 0);
  const isEmpty = computed(() => isLoaded.value && rows.value.length === 0);

  return { rows, total, totalPages, isPending, isLoaded, hasLoadError, isEmpty, reload };
}
