import { describe, expect, it, vi } from "vitest";

import { registerStoreReset, resetAllStores } from "@/stores/reset-stores";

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
