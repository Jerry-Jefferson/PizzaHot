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

    it("rethrows the action error", async () => {
      const error = new Error("Boom");
      const { run } = useAction(() => Promise.reject(error));

      await expect(run()).rejects.toBe(error);
    });
  });

  describe("isRunning without a key", () => {
    it("is false before the first run", () => {
      const { isRunning } = useAction(() => Promise.resolve());

      expect(isRunning()).toBe(false);
    });

    it("is true while the action is in flight", async () => {
      const request = deferred<undefined>();
      const { run, isRunning } = useAction(() => request.promise);

      const pendingRun = run();

      expect(isRunning()).toBe(true);
      request.resolve(undefined);
      await pendingRun;
    });

    it("is false after the action resolves", async () => {
      const { run, isRunning } = useAction(() => Promise.resolve());

      await run();

      expect(isRunning()).toBe(false);
    });

    it("is false after the action rejects", async () => {
      const { run, isRunning } = useAction(() => Promise.reject(new Error("Boom")));

      await run().catch(() => undefined);

      expect(isRunning()).toBe(false);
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

      expect(isRunning()).toBe(true);
      second.resolve(undefined);
      await secondRun;
    });

    it("is true when any key is running", async () => {
      const response = deferred<undefined>();
      const { run, isRunning } = useAction((_id: string) => response.promise, {
        keyOf: (id) => id,
      });

      const pendingRun = run("a");

      expect(isRunning()).toBe(true);
      response.resolve(undefined);
      await pendingRun;
    });
  });

  describe("isRunning with a key", () => {
    it("marks only the running key while the action is in flight", async () => {
      const response = deferred<undefined>();
      const { run, isRunning, runningKeys } = useAction((_id: string) => response.promise, {
        keyOf: (id) => id,
      });

      const pendingRun = run("a");
      const stateWhileRunning = [isRunning("a"), isRunning("b"), [...runningKeys]];
      response.resolve(undefined);
      await pendingRun;

      expect(stateWhileRunning).toEqual([true, false, ["a"]]);
      expect(isRunning("a")).toBe(false);
    });

    it("keeps a key running until every overlapping run for it has finished", async () => {
      const first = deferred<undefined>();
      const second = deferred<undefined>();
      const action = vi
        .fn<(id: string) => Promise<undefined>>()
        .mockReturnValueOnce(first.promise)
        .mockReturnValueOnce(second.promise);
      const { run, isRunning } = useAction(action, { keyOf: (id) => id });
      const firstRun = run("a");
      const secondRun = run("a");

      first.resolve(undefined);
      await firstRun;
      const runningAfterFirst = isRunning("a");
      second.resolve(undefined);
      await secondRun;

      expect(runningAfterFirst).toBe(true);
      expect(isRunning("a")).toBe(false);
    });

    it("clears the key when the action rejects", async () => {
      const failure = new Error("Conflict");
      const { run, isRunning } = useAction((_id: string) => Promise.reject(failure), {
        keyOf: (id) => id,
      });

      await expect(run("a")).rejects.toBe(failure);

      expect(isRunning("a")).toBe(false);
    });
  });
});
