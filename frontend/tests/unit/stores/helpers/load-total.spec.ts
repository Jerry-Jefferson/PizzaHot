import { afterEach, describe, expect, it, vi } from "vitest";
import { ref } from "vue";

import { createTotalLoader } from "@/stores/helpers/load-total";

function deferred<T>() {
  let resolve!: (value: T) => void;
  const promise = new Promise<T>((onResolve) => {
    resolve = onResolve;
  });
  return { promise, resolve };
}

afterEach(() => {
  vi.restoreAllMocks();
});

describe("createTotalLoader", () => {
  describe("load", () => {
    it("stores the total of the response", async () => {
      const total = ref<number | null>(null);
      const loader = createTotalLoader({
        request: () => Promise.resolve({ total: 42 }),
        total,
        context: "Count",
      });

      await loader.load();

      expect(total.value).toBe(42);
    });

    it("logs a failure and keeps the earlier total", async () => {
      const consoleError = vi.spyOn(console, "error").mockImplementation(() => undefined);
      const failure = new Error("Network Error");
      const total = ref<number | null>(7);
      const loader = createTotalLoader({
        request: () => Promise.reject(failure),
        total,
        context: "Count",
      });

      await loader.load();

      expect(total.value).toBe(7);
      expect(consoleError).toHaveBeenCalledWith("[Count]", failure);
    });

    it("sets the loading flag while the request is in flight", async () => {
      const response = deferred<{ total: number }>();
      const isLoading = ref(false);
      const loader = createTotalLoader({
        request: () => response.promise,
        total: ref<number | null>(null),
        context: "Count",
        isLoading,
      });

      const loading = loader.load();
      const loadingWhileInFlight = isLoading.value;
      response.resolve({ total: 3 });
      await loading;

      expect(loadingWhileInFlight).toBe(true);
      expect(isLoading.value).toBe(false);
    });

    it("clears the loading flag when the request fails", async () => {
      vi.spyOn(console, "error").mockImplementation(() => undefined);
      const isLoading = ref(false);
      const loader = createTotalLoader({
        request: () => Promise.reject(new Error("Network Error")),
        total: ref<number | null>(null),
        context: "Count",
        isLoading,
      });

      await loader.load();

      expect(isLoading.value).toBe(false);
    });

    it("makes one request when asked twice while the first is in flight", async () => {
      const request = vi.fn(() => Promise.resolve({ total: 5 }));
      const loader = createTotalLoader({ request, total: ref<number | null>(null), context: "Count" });

      await Promise.all([loader.load(), loader.load()]);

      expect(request).toHaveBeenCalledOnce();
    });

    it("requests again once the earlier request has finished", async () => {
      const request = vi.fn(() => Promise.resolve({ total: 5 }));
      const loader = createTotalLoader({ request, total: ref<number | null>(null), context: "Count" });
      await loader.load();

      await loader.load();

      expect(request).toHaveBeenCalledTimes(2);
    });
  });

  describe("cancel", () => {
    it("drops a response that arrives after the cancel", async () => {
      const response = deferred<{ total: number }>();
      const total = ref<number | null>(null);
      const isLoading = ref(false);
      const loader = createTotalLoader({
        request: () => response.promise,
        total,
        context: "Count",
        isLoading,
      });
      const loading = loader.load();

      loader.cancel();
      response.resolve({ total: 9 });
      await loading;

      expect(total.value).toBeNull();
      expect(isLoading.value).toBe(false);
    });

    it("lets the next load start a new request while the cancelled one is in flight", async () => {
      const staleResponse = deferred<{ total: number }>();
      const request = vi
        .fn<() => Promise<{ total: number }>>()
        .mockReturnValueOnce(staleResponse.promise)
        .mockResolvedValueOnce({ total: 4 });
      const total = ref<number | null>(null);
      const loader = createTotalLoader({ request, total, context: "Count" });
      const staleLoading = loader.load();
      loader.cancel();

      await loader.load();
      staleResponse.resolve({ total: 99 });
      await staleLoading;

      expect(request).toHaveBeenCalledTimes(2);
      expect(total.value).toBe(4);
    });
  });
});
