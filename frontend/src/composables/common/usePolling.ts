import { onScopeDispose, watch } from "vue";

import { logError } from "@/utils/logger";

interface PollingOptions {
  immediate?: boolean;
}

export function usePolling(
  poll: () => Promise<void>,
  interval: () => number | false,
  { immediate = false }: PollingOptions = {}
): void {
  let timer: ReturnType<typeof setTimeout> | undefined;
  let isPolling = false;
  let isDisposed = false;

  function stop(): void {
    clearTimeout(timer);
    timer = undefined;
  }

  function schedule(): void {
    stop();
    const delay = interval();
    if (isDisposed || isPolling || document.hidden || delay === false) {
      return;
    }
    timer = setTimeout(tick, delay);
  }

  function finishTick(): void {
    isPolling = false;
    schedule();
  }

  function tick(): void {
    stop();
    isPolling = true;
    poll().then(finishTick, (error: unknown) => {
      logError("Polling")(error);
      finishTick();
    });
  }

  function handleVisibilityChange(): void {
    if (document.hidden) {
      stop();
      return;
    }
    if (!isPolling && interval() !== false) {
      tick();
    }
  }

  watch(interval, schedule);
  if (immediate) {
    tick();
  } else {
    schedule();
  }
  document.addEventListener("visibilitychange", handleVisibilityChange);

  onScopeDispose(() => {
    isDisposed = true;
    stop();
    document.removeEventListener("visibilitychange", handleVisibilityChange);
  });
}
