import { describe, expect, it, vi } from "vitest";
import { ref } from "vue";

import { createLatestRequest } from "@/stores/helpers/latest-request";

function deferred<T>() {
  let resolve!: (value: T) => void;
  let reject!: (reason: unknown) => void;
  const promise = new Promise<T>((onResolve, onReject) => {
    resolve = onResolve;
    reject = onReject;
  });
  return { promise, resolve, reject };
}

function setup() {
  const isLoading = ref(false);
  const error = ref<unknown>(null);
  const commit = vi.fn<(result: string) => void>();
  const request = createLatestRequest({ isLoading, error });
  return { isLoading, error, commit, request };
}

describe("createLatestRequest", () => {
  describe("run", () => {
    it("sets the loading flag while the request is in flight", async () => {
      const { isLoading, commit, request } = setup();
      const response = deferred<string>();

      const running = request.run(() => response.promise, commit);
      const loadingWhileInFlight = isLoading.value;
      response.resolve("data");
      await running;

      expect(loadingWhileInFlight).toBe(true);
      expect(isLoading.value).toBe(false);
    });

    it("commits the result and clears an earlier error when the request succeeds", async () => {
      const { error, commit, request } = setup();
      error.value = new Error("Earlier failure");

      await request.run(() => Promise.resolve("data"), commit);

      expect(commit).toHaveBeenCalledExactlyOnceWith("data");
      expect(error.value).toBeNull();
    });

    it("stores the error without committing when the request fails", async () => {
      const { isLoading, error, commit, request } = setup();
      const failure = new Error("Network Error");

      await request.run(() => Promise.reject(failure), commit);

      expect(error.value).toBe(failure);
      expect(commit).not.toHaveBeenCalled();
      expect(isLoading.value).toBe(false);
    });

    it("commits only the latest response when responses arrive in reverse order", async () => {
      const { isLoading, commit, request } = setup();
      const first = deferred<string>();
      const second = deferred<string>();
      const firstRun = request.run(() => first.promise, commit);
      const secondRun = request.run(() => second.promise, commit);

      second.resolve("second");
      await secondRun;
      first.resolve("first");
      await firstRun;

      expect(commit).toHaveBeenCalledExactlyOnceWith("second");
      expect(isLoading.value).toBe(false);
    });

    it("ignores the error of a request that is no longer the latest", async () => {
      const { error, commit, request } = setup();
      const first = deferred<string>();
      const firstRun = request.run(() => first.promise, commit);
      await request.run(() => Promise.resolve("second"), commit);

      first.reject(new Error("Stale failure"));
      await firstRun;

      expect(error.value).toBeNull();
    });

    it("works without a loading flag", async () => {
      const error = ref<unknown>(null);
      const commit = vi.fn<(result: string) => void>();
      const request = createLatestRequest({ error });

      await request.run(() => Promise.resolve("data"), commit);

      expect(commit).toHaveBeenCalledExactlyOnceWith("data");
    });
  });

  describe("cancel", () => {
    it("drops a response that arrives after cancelling and clears the loading flag", async () => {
      const { isLoading, error, commit, request } = setup();
      const response = deferred<string>();
      const running = request.run(() => response.promise, commit);

      request.cancel();
      response.reject(new Error("Late failure"));
      await running;

      expect(commit).not.toHaveBeenCalled();
      expect(error.value).toBeNull();
      expect(isLoading.value).toBe(false);
    });
  });

  describe("guard", () => {
    it("stays true while no other request has started", async () => {
      const { commit, request } = setup();
      await request.run(() => Promise.resolve("data"), commit);

      const isCurrent = request.guard();

      expect(isCurrent()).toBe(true);
    });

    it("turns false once another request starts", async () => {
      const { commit, request } = setup();
      await request.run(() => Promise.resolve("first"), commit);
      const isCurrent = request.guard();

      await request.run(() => Promise.resolve("second"), commit);

      expect(isCurrent()).toBe(false);
    });

    it("is false before any request has started", () => {
      const { request } = setup();

      const isCurrent = request.guard();

      expect(isCurrent()).toBe(false);
    });

    it("turns false after cancelling", async () => {
      const { commit, request } = setup();
      await request.run(() => Promise.resolve("data"), commit);
      const isCurrent = request.guard();

      request.cancel();

      expect(isCurrent()).toBe(false);
    });
  });
});
