import { createPinia, setActivePinia } from "pinia";
import { beforeEach, describe, expect, it, vi } from "vitest";

import * as analyticsApi from "@/services/api/analytics";
import { useAnalyticsStore } from "@/stores/analytics";
import { resetAllStores } from "@/stores/helpers/reset-stores";
import type { MostOrderedPizza, UserAboveAverageCheck } from "@/types/analytics.types";

vi.mock("@/services/api/analytics", () => ({
  getPopularPizza: vi.fn(),
  getHighestChecks: vi.fn(),
}));

const DIAVOLA: MostOrderedPizza = { pizzaName: "Diavola", orderCount: 7 };
const MARGHERITA: MostOrderedPizza = { pizzaName: "Margherita", orderCount: 3 };

const CUSTOMERS: UserAboveAverageCheck[] = [
  {
    userId: "u1",
    email: "ada@example.com",
    name: "Ada",
    orderCount: 5,
    averageCheck: 42,
    globalAverageCheck: 30,
  },
];

function deferred<T>() {
  let resolve!: (value: T) => void;
  let reject!: (reason: unknown) => void;
  const promise = new Promise<T>((onResolve, onReject) => {
    resolve = onResolve;
    reject = onReject;
  });
  return { promise, resolve, reject };
}

beforeEach(() => {
  setActivePinia(createPinia());
  vi.resetAllMocks();
});

describe("analytics store", () => {
  describe("fetchPopularPizza", () => {
    it("loads the most ordered pizza for the given month and year", async () => {
      vi.mocked(analyticsApi.getPopularPizza).mockResolvedValue(DIAVOLA);
      const analytics = useAnalyticsStore();

      const loading = analytics.fetchPopularPizza(3, 2026);

      expect(analytics.isPopularPizzaLoading).toBe(true);
      await loading;
      expect(analyticsApi.getPopularPizza).toHaveBeenCalledWith(3, 2026);
      expect(analytics.popularPizza).toEqual(DIAVOLA);
      expect(analytics.isPopularPizzaLoading).toBe(false);
      expect(analytics.popularPizzaError).toBeNull();
    });

    it("keeps null when the month has no orders", async () => {
      vi.mocked(analyticsApi.getPopularPizza).mockResolvedValue(null);
      const analytics = useAnalyticsStore();

      await analytics.fetchPopularPizza(3, 2026);

      expect(analytics.popularPizza).toBeNull();
      expect(analytics.popularPizzaError).toBeNull();
    });

    it("stores the error and keeps the previously loaded pizza", async () => {
      const failure = new Error("Network Error");
      vi.mocked(analyticsApi.getPopularPizza)
        .mockResolvedValueOnce(DIAVOLA)
        .mockRejectedValueOnce(failure);
      const analytics = useAnalyticsStore();

      await analytics.fetchPopularPizza(3, 2026);
      await analytics.fetchPopularPizza(3, 2026);

      expect(analytics.popularPizzaError).toBe(failure);
      expect(analytics.popularPizza).toEqual(DIAVOLA);
      expect(analytics.isPopularPizzaLoading).toBe(false);
    });

    it("drops another month's pizza while a different month loads", async () => {
      const april = deferred<MostOrderedPizza | null>();
      vi.mocked(analyticsApi.getPopularPizza)
        .mockResolvedValueOnce(DIAVOLA)
        .mockReturnValueOnce(april.promise);
      const analytics = useAnalyticsStore();
      await analytics.fetchPopularPizza(3, 2026);

      const loading = analytics.fetchPopularPizza(4, 2026);
      const pizzaWhileLoading = analytics.popularPizza;
      april.resolve(null);
      await loading;

      expect(pizzaWhileLoading).toBeNull();
    });

    it("shows no pizza when a different month fails to load", async () => {
      vi.mocked(analyticsApi.getPopularPizza)
        .mockResolvedValueOnce(DIAVOLA)
        .mockRejectedValueOnce(new Error("Network Error"));
      const analytics = useAnalyticsStore();
      await analytics.fetchPopularPizza(3, 2026);

      await analytics.fetchPopularPizza(4, 2026);

      expect(analytics.popularPizza).toBeNull();
    });

    it("clears the previous error when it fetches again", async () => {
      vi.mocked(analyticsApi.getPopularPizza)
        .mockRejectedValueOnce(new Error("Network Error"))
        .mockResolvedValueOnce(DIAVOLA);
      const analytics = useAnalyticsStore();

      await analytics.fetchPopularPizza(3, 2026);
      await analytics.fetchPopularPizza(3, 2026);

      expect(analytics.popularPizzaError).toBeNull();
      expect(analytics.popularPizza).toEqual(DIAVOLA);
    });

    it("ignores a response for a month that is no longer the latest", async () => {
      const march = deferred<MostOrderedPizza | null>();
      const april = deferred<MostOrderedPizza | null>();
      vi.mocked(analyticsApi.getPopularPizza)
        .mockReturnValueOnce(march.promise)
        .mockReturnValueOnce(april.promise);
      const analytics = useAnalyticsStore();

      const marchLoading = analytics.fetchPopularPizza(3, 2026);
      const aprilLoading = analytics.fetchPopularPizza(4, 2026);
      april.resolve(MARGHERITA);
      await aprilLoading;
      march.resolve(DIAVOLA);
      await marchLoading;

      expect(analytics.popularPizza).toEqual(MARGHERITA);
      expect(analytics.isPopularPizzaLoading).toBe(false);
    });

    it("stays loading while the latest request is in flight after an older one settles", async () => {
      const march = deferred<MostOrderedPizza | null>();
      const april = deferred<MostOrderedPizza | null>();
      vi.mocked(analyticsApi.getPopularPizza)
        .mockReturnValueOnce(march.promise)
        .mockReturnValueOnce(april.promise);
      const analytics = useAnalyticsStore();

      const marchLoading = analytics.fetchPopularPizza(3, 2026);
      const aprilLoading = analytics.fetchPopularPizza(4, 2026);
      march.reject(new Error("Network Error"));
      await marchLoading;

      expect(analytics.isPopularPizzaLoading).toBe(true);
      expect(analytics.popularPizzaError).toBeNull();
      expect(analytics.popularPizza).toBeNull();
      april.resolve(MARGHERITA);
      await aprilLoading;
    });
  });

  describe("fetchHighestChecks", () => {
    it("loads the customers above the average check", async () => {
      vi.mocked(analyticsApi.getHighestChecks).mockResolvedValue(CUSTOMERS);
      const analytics = useAnalyticsStore();

      const loading = analytics.fetchHighestChecks();

      expect(analytics.isHighestChecksLoading).toBe(true);
      await loading;
      expect(analyticsApi.getHighestChecks).toHaveBeenCalledTimes(1);
      expect(analytics.highestChecks).toEqual(CUSTOMERS);
      expect(analytics.isHighestChecksLoading).toBe(false);
    });

    it("stores the error when the customers fail to load", async () => {
      const failure = new Error("Network Error");
      vi.mocked(analyticsApi.getHighestChecks).mockRejectedValue(failure);
      const analytics = useAnalyticsStore();

      await analytics.fetchHighestChecks();

      expect(analytics.highestChecksError).toBe(failure);
      expect(analytics.highestChecks).toBeNull();
      expect(analytics.isHighestChecksLoading).toBe(false);
    });
  });

  describe("$reset", () => {
    it("clears all analytics data when every store is reset", async () => {
      vi.mocked(analyticsApi.getPopularPizza).mockResolvedValue(DIAVOLA);
      vi.mocked(analyticsApi.getHighestChecks).mockRejectedValue(new Error("Network Error"));
      const analytics = useAnalyticsStore();
      await analytics.fetchPopularPizza(3, 2026);
      await analytics.fetchHighestChecks();

      resetAllStores();

      expect(analytics.popularPizza).toBeNull();
      expect(analytics.popularPizzaError).toBeNull();
      expect(analytics.highestChecks).toBeNull();
      expect(analytics.highestChecksError).toBeNull();
    });

    it("drops a popular pizza response that arrives after the reset", async () => {
      const march = deferred<MostOrderedPizza | null>();
      vi.mocked(analyticsApi.getPopularPizza).mockReturnValueOnce(march.promise);
      const analytics = useAnalyticsStore();

      const loading = analytics.fetchPopularPizza(3, 2026);
      analytics.$reset();
      march.resolve(DIAVOLA);
      await loading;

      expect(analytics.popularPizza).toBeNull();
      expect(analytics.isPopularPizzaLoading).toBe(false);
    });
  });
});
