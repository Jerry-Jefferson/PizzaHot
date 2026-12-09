import { describe, expect, it } from "@jest/globals";

import type { OrderItem } from "../order-items/order-item.entity.ts";
import { OrderItemResponseDto } from "../order-items/order-item-response.dto.ts";

const item = (overrides: Partial<OrderItem> = {}): OrderItem =>
  ({
    id: "i1",
    pizzaId: "p1",
    pizzaName: "Margherita",
    pizzaImage: "/uploads/pizzas/p1.png",
    priceAtPurchase: 8.5,
    quantity: 3,
    ...overrides,
  }) as OrderItem;

describe("OrderItemResponseDto", () => {
  describe("fromEntity", () => {
    it("maps the purchase snapshot and computes the subtotal", () => {
      expect(OrderItemResponseDto.fromEntity(item())).toEqual({
        id: "i1",
        pizzaId: "p1",
        pizzaName: "Margherita",
        pizzaImage: "/uploads/pizzas/p1.png",
        priceAtPurchase: 8.5,
        quantity: 3,
        subtotal: 25.5,
      });
    });

    it("keeps a missing image as null", () => {
      expect(OrderItemResponseDto.fromEntity(item({ pizzaImage: null })).pizzaImage).toBeNull();
    });
  });
});
