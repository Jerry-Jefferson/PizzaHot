import { computed, type ComputedRef, type MaybeRefOrGetter, toValue } from "vue";

import type { Paginated } from "@/types/pagination.types";

interface PagedListSource<T> {
  page: MaybeRefOrGetter<Paginated<T> | null>;
  isLoading: MaybeRefOrGetter<boolean>;
  error: MaybeRefOrGetter<unknown>;
}

interface PagedList<T> {
  rows: ComputedRef<T[]>;
  total: ComputedRef<number>;
  totalPages: ComputedRef<number>;
  isPending: ComputedRef<boolean>;
  isLoaded: ComputedRef<boolean>;
  hasLoadError: ComputedRef<boolean>;
  isEmpty: ComputedRef<boolean>;
}

export function usePagedList<T>({ page, isLoading, error }: PagedListSource<T>): PagedList<T> {
  const hasPage = computed(() => toValue(page) !== null);
  const hasError = computed(() => toValue(error) !== null);

  const rows = computed(() => toValue(page)?.data ?? []);
  const total = computed(() => toValue(page)?.total ?? 0);
  const totalPages = computed(() => toValue(page)?.totalPages ?? 0);
  const isPending = computed(() => toValue(isLoading) && !hasPage.value);
  const isLoaded = computed(() => hasPage.value && !hasError.value);
  const hasLoadError = computed(() => hasError.value && !hasPage.value);
  const isEmpty = computed(() => isLoaded.value && rows.value.length === 0);

  return { rows, total, totalPages, isPending, isLoaded, hasLoadError, isEmpty };
}
