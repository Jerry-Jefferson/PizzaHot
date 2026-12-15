import { describe, expect, it } from "vitest";
import { ref } from "vue";

import { useLoadState } from "@/composables/common/useLoadState";

function setup(initial: { data?: string | null; isLoading?: boolean; error?: unknown }) {
  const data = ref<string | null>(initial.data ?? null);
  const isLoading = ref(initial.isLoading ?? false);
  const error = ref<unknown>(initial.error ?? null);
  return { data, state: useLoadState({ data, isLoading, error }) };
}

describe("useLoadState", () => {
  it("is pending while the first load is in flight", () => {
    const { state } = setup({ isLoading: true });

    expect(state.isPending.value).toBe(true);
    expect(state.isLoaded.value).toBe(false);
  });

  it("is not pending while loaded data refetches", () => {
    const { state } = setup({ data: "loaded", isLoading: true });

    expect(state.isPending.value).toBe(false);
    expect(state.isLoaded.value).toBe(true);
  });

  it("reports a load error only while nothing has loaded", () => {
    const { data, state } = setup({ error: new Error("Network Error") });
    const hadLoadErrorWithoutData = state.hasLoadError.value;

    data.value = "loaded";

    expect(hadLoadErrorWithoutData).toBe(true);
    expect(state.hasLoadError.value).toBe(false);
    expect(state.isLoaded.value).toBe(false);
  });

  it("accepts getters as sources", () => {
    const state = useLoadState({ data: () => null, isLoading: () => true, error: () => null });

    expect(state.isPending.value).toBe(true);
  });
});
