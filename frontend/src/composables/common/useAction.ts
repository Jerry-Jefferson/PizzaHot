import { shallowReactive } from "vue";

interface Action<TArgs extends unknown[], TResult, TKey> {
  run: (...args: TArgs) => Promise<TResult>;
  isRunning: (key?: TKey) => boolean;
  runningKeys: ReadonlySet<TKey>;
}

interface ActionOptions<TArgs extends unknown[], TKey> {
  keyOf?: (...args: TArgs) => TKey;
}

const SINGLE_KEY = Symbol("action");

export function useAction<TArgs extends unknown[], TResult, TKey = never>(
  action: (...args: TArgs) => Promise<TResult>,
  { keyOf }: ActionOptions<TArgs, TKey> = {}
): Action<TArgs, TResult, TKey> {
  const runningKeys = shallowReactive(new Set<TKey>());
  const runCounts = new Map<TKey, number>();

  function start(key: TKey): void {
    runCounts.set(key, (runCounts.get(key) ?? 0) + 1);
    runningKeys.add(key);
  }

  function finish(key: TKey): void {
    const remaining = (runCounts.get(key) ?? 1) - 1;
    if (remaining > 0) {
      runCounts.set(key, remaining);
      return;
    }
    runCounts.delete(key);
    runningKeys.delete(key);
  }

  async function run(...args: TArgs): Promise<TResult> {
    const key = keyOf ? keyOf(...args) : (SINGLE_KEY as TKey);
    start(key);
    try {
      return await action(...args);
    } finally {
      finish(key);
    }
  }

  function isRunning(key?: TKey): boolean {
    return key === undefined ? runningKeys.size > 0 : runningKeys.has(key);
  }

  return { run, isRunning, runningKeys };
}
