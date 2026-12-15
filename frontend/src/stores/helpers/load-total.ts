import type { Ref } from "vue";

import { logError } from "@/utils/logger";

interface TotalLoaderOptions {
  request: () => Promise<{ total: number }>;
  total: Ref<number | null>;
  context: string;
  isLoading?: Ref<boolean>;
}

export interface TotalLoader {
  load: () => Promise<void>;
  cancel: () => void;
}

export function createTotalLoader({
  request,
  total,
  context,
  isLoading,
}: TotalLoaderOptions): TotalLoader {
  let inFlight: Promise<void> | null = null;
  let session = {};

  function setLoading(value: boolean): void {
    if (isLoading) {
      isLoading.value = value;
    }
  }

  function load(): Promise<void> {
    if (inFlight) {
      return inFlight;
    }
    const loadSession = session;
    const isCurrent = (): boolean => loadSession === session;
    setLoading(true);
    inFlight = request()
      .then(
        (result) => {
          if (isCurrent()) {
            total.value = result.total;
          }
        },
        (error: unknown) => {
          if (isCurrent()) {
            logError(context)(error);
          }
        }
      )
      .finally(() => {
        if (isCurrent()) {
          inFlight = null;
          setLoading(false);
        }
      });
    return inFlight;
  }

  function cancel(): void {
    session = {};
    inFlight = null;
    setLoading(false);
  }

  return { load, cancel };
}
