import { afterEach, describe, expect, it, vi } from "vitest";

import { registerStoreReset, resetAllStores } from "@/stores/helpers/reset-stores";

afterEach(() => {
  registerStoreReset("failing-spec", () => undefined);
  vi.restoreAllMocks();
});

describe("reset-stores", () => {
  describe("resetAllStores", () => {
    it("calls the reset of every registered store", () => {
      const resetCart = vi.fn<() => void>();
      const resetOrders = vi.fn<() => void>();
      registerStoreReset("cart-spec", resetCart);
      registerStoreReset("orders-spec", resetOrders);

      resetAllStores();

      expect(resetCart).toHaveBeenCalledOnce();
      expect(resetOrders).toHaveBeenCalledOnce();
    });

    it("keeps resetting the other stores and logs the error when one reset throws", () => {
      const consoleError = vi.spyOn(console, "error").mockImplementation(() => undefined);
      const failure = new Error("Reset failed");
      const resetAfterFailure = vi.fn<() => void>();
      registerStoreReset("failing-spec", () => {
        throw failure;
      });
      registerStoreReset("after-failure-spec", resetAfterFailure);

      resetAllStores();

      expect(resetAfterFailure).toHaveBeenCalledOnce();
      expect(consoleError).toHaveBeenCalledWith("[Store reset: failing-spec]", failure);
    });

    it("calls only the latest reset when a store id is registered twice", () => {
      const staleReset = vi.fn<() => void>();
      const currentReset = vi.fn<() => void>();
      registerStoreReset("recreated-spec", staleReset);
      registerStoreReset("recreated-spec", currentReset);

      resetAllStores();

      expect(staleReset).not.toHaveBeenCalled();
      expect(currentReset).toHaveBeenCalledOnce();
    });
  });
});
