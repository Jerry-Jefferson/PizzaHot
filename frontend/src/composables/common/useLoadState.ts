import { computed, type ComputedRef, type MaybeRefOrGetter, toValue } from "vue";

interface LoadSource {
  data: MaybeRefOrGetter<unknown>;
  isLoading: MaybeRefOrGetter<boolean>;
  error: MaybeRefOrGetter<unknown>;
}

export interface LoadState {
  isPending: ComputedRef<boolean>;
  isLoaded: ComputedRef<boolean>;
  hasLoadError: ComputedRef<boolean>;
}

export function useLoadState({ data, isLoading, error }: LoadSource): LoadState {
  const hasData = computed(() => toValue(data) !== null);
  const hasError = computed(() => toValue(error) !== null);

  return {
    isPending: computed(() => toValue(isLoading) && !hasData.value),
    isLoaded: computed(() => hasData.value && !hasError.value),
    hasLoadError: computed(() => hasError.value && !hasData.value),
  };
}
