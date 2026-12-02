import { onScopeDispose, watch } from "vue";

import { logError } from "@/utils/logger";

export function usePolling(poll: () => Promise<void>, interval: () => number | false): void {
  let timer: ReturnType<typeof setTimeout> | undefined;
  let isDisposed = false;

  function stop(): void {
    clearTimeout(timer);
    timer = undefined;
  }

  function schedule(): void {
    stop();
    const delay = interval();
    if (isDisposed || delay === false) {
      return;
    }
    timer = setTimeout(() => {
      tick().catch(logError("Polling"));
    }, delay);
  }

  async function tick(): Promise<void> {
    timer = undefined;
    if (!document.hidden) {
      await poll().catch(logError("Polling"));
    }
    schedule();
  }

  watch(interval, schedule, { immediate: true });

  onScopeDispose(() => {
    isDisposed = true;
    stop();
  });
}
