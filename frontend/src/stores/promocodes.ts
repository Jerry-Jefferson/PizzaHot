import { acceptHMRUpdate, defineStore } from "pinia";
import { ref } from "vue";

import * as promocodesApi from "@/services/api/promocodes";
import type { Promocode, PromocodePayload } from "@/types/promocode.types";
import { getErrorStatus } from "@/utils/errors";

import { registerStoreReset } from "./reset-stores";

interface SavePromocodeParams {
  payload: PromocodePayload;
  existing?: Promocode;
  active?: boolean;
}

async function sendActiveState(id: string, active: boolean): Promise<void> {
  if (active) {
    await promocodesApi.restorePromocode(id);
  } else {
    await promocodesApi.deletePromocode(id);
  }
}

async function updateExisting(
  existing: Promocode,
  payload: PromocodePayload,
  active: boolean
): Promise<void> {
  const wasActive = existing.deletedAt === null;
  try {
    await promocodesApi.updatePromocode(existing.id, payload);
  } catch (error) {
    if (getErrorStatus(error) !== 404 || wasActive || !active) {
      throw error;
    }
    await promocodesApi.restorePromocode(existing.id);
    await promocodesApi.updatePromocode(existing.id, payload);
    return;
  }
  if (active !== wasActive) {
    await sendActiveState(existing.id, active);
  }
}

export const usePromocodesStore = defineStore("promocodes", () => {
  const items = ref<Promocode[] | null>(null);
  const isLoading = ref(false);
  const error = ref<unknown>(null);

  let latestFetch: object | null = null;

  async function fetchAll(): Promise<void> {
    const request = {};
    latestFetch = request;
    // Toggles refetch on settle and can overlap; only the latest list response may write state.
    const isLatest = (): boolean => request === latestFetch;
    isLoading.value = true;
    error.value = null;
    try {
      const result = await promocodesApi.listPromocodes();
      if (isLatest()) {
        items.value = result;
      }
    } catch (fetchError) {
      if (isLatest()) {
        error.value = fetchError;
      }
    } finally {
      if (isLatest()) {
        isLoading.value = false;
      }
    }
  }

  function setDeletedAt(id: string, deletedAt: string | null): void {
    items.value =
      items.value?.map((promocode) =>
        promocode.id === id ? { ...promocode, deletedAt } : promocode
      ) ?? null;
  }

  async function setActive(id: string, active: boolean): Promise<void> {
    const previousDeletedAt = items.value?.find((promocode) => promocode.id === id)?.deletedAt;
    setDeletedAt(id, active ? null : new Date().toISOString());
    try {
      await sendActiveState(id, active);
    } catch (toggleError) {
      if (previousDeletedAt !== undefined) {
        setDeletedAt(id, previousDeletedAt);
      }
      throw toggleError;
    } finally {
      await fetchAll();
    }
  }

  async function save({ payload, existing, active = true }: SavePromocodeParams): Promise<void> {
    try {
      if (existing) {
        await updateExisting(existing, payload, active);
      } else {
        await promocodesApi.createPromocode(payload);
      }
    } finally {
      await fetchAll();
    }
  }

  function $reset(): void {
    latestFetch = null;
    items.value = null;
    isLoading.value = false;
    error.value = null;
  }

  registerStoreReset("promocodes", $reset);

  return { items, isLoading, error, fetchAll, setActive, save, $reset };
});

if (import.meta.hot) {
  import.meta.hot.accept(acceptHMRUpdate(usePromocodesStore, import.meta.hot));
}
