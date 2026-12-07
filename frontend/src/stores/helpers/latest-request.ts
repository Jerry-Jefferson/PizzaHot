import type { Ref } from "vue";

interface LatestRequestState {
  error: Ref<unknown>;
  isLoading?: Ref<boolean>;
}

export interface LatestRequest {
  run: <T>(request: () => Promise<T>, commit: (result: T) => void) => Promise<void>;
  guard: () => () => boolean;
  cancel: () => void;
}

// Paging, searching, polling and route changes overlap and their responses arrive out of order;
// only the latest request may write state, and none may after cancel() (sign-out, reset).
export function createLatestRequest({ error, isLoading }: LatestRequestState): LatestRequest {
  let current: object | null = null;

  function setLoading(value: boolean): void {
    if (isLoading) {
      isLoading.value = value;
    }
  }

  function guard(): () => boolean {
    const token = current;
    return () => token !== null && token === current;
  }

  async function run<T>(request: () => Promise<T>, commit: (result: T) => void): Promise<void> {
    current = {};
    const isLatest = guard();
    setLoading(true);
    error.value = null;
    try {
      const result = await request();
      if (isLatest()) {
        commit(result);
      }
    } catch (requestError) {
      if (isLatest()) {
        error.value = requestError;
      }
    } finally {
      if (isLatest()) {
        setLoading(false);
      }
    }
  }

  function cancel(): void {
    current = null;
    setLoading(false);
  }

  return { run, guard, cancel };
}
