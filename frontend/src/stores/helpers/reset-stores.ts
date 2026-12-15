import { logError } from "@/utils/logger";

const storeResets = new Map<string, () => void>();

export function registerStoreReset(storeId: string, reset: () => void): void {
  storeResets.set(storeId, reset);
}

export function resetAllStores(): void {
  storeResets.forEach((reset, storeId) => {
    try {
      reset();
    } catch (error) {
      logError(`Store reset: ${storeId}`)(error);
    }
  });
}
