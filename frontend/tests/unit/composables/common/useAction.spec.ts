import { describe, expect, it, vi } from "vitest";

import { useAction } from "@/composables/common/useAction";

function deferred<T>() {
  let resolve!: (value: T) => void;
  let reject!: (error: unknown) => void;
  const promise = new Promise<T>((onResolve, onReject) => {
    resolve = onResolve;
    reject = onReject;
  });
  return { promise, resolve, reject };
}

describe("useAction", () => {
  describe("run", () => {
    it("passes the arguments through and returns the action result", async () => {
      const action = vi.fn((left: number, right: number) => Promise.resolve(left + right));
      const { run } = useAction(action);

      const result = await run(2, 3);

      expect(action).toHaveBeenCalledWith(2, 3);
      expect(result).toBe(5);
    });

    it("re-throws the action error", async () => {
      const error = new Error("Boom");
      const { run } = useAction(() => Promise.reject(error));

      await expect(run()).rejects.toBe(error);
    });
  });

  describe("isRunning", () => {
    it("is false before the action runs", () => {
      const { isRunning } = useAction(() => Promise.resolve());

      expect(isRunning.value).toBe(false);
    });

    it("is true while the action is in flight", async () => {
      const request = deferred<undefined>();
      const { run, isRunning } = useAction(() => request.promise);

      const pendingRun = run();

      expect(isRunning.value).toBe(true);
      request.resolve(undefined);
      await pendingRun;
    });

    it("is false after the action resolves", async () => {
      const { run, isRunning } = useAction(() => Promise.resolve());

      await run();

      expect(isRunning.value).toBe(false);
    });

    it("is false after the action rejects", async () => {
      const { run, isRunning } = useAction(() => Promise.reject(new Error("Boom")));

      await run().catch(() => undefined);

      expect(isRunning.value).toBe(false);
    });

    it("stays true while an overlapping run is still in flight", async () => {
      const first = deferred<undefined>();
      const second = deferred<undefined>();
      const requests = [first.promise, second.promise];
      const { run, isRunning } = useAction(() => requests.shift() ?? Promise.resolve(undefined));
      const firstRun = run();
      const secondRun = run();

      first.resolve(undefined);
      await firstRun;

      expect(isRunning.value).toBe(true);
      second.resolve(undefined);
      await secondRun;
    });
  });
});
