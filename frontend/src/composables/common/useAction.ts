import { computed, type ComputedRef, ref } from "vue";

interface Action<TArgs extends unknown[], TResult> {
  run: (...args: TArgs) => Promise<TResult>;
  isRunning: ComputedRef<boolean>;
}

export function useAction<TArgs extends unknown[], TResult>(
  action: (...args: TArgs) => Promise<TResult>
): Action<TArgs, TResult> {
  const runningCount = ref(0);

  async function run(...args: TArgs): Promise<TResult> {
    runningCount.value += 1;
    try {
      return await action(...args);
    } finally {
      runningCount.value -= 1;
    }
  }

  return { run, isRunning: computed(() => runningCount.value > 0) };
}
