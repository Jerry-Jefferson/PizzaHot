import { describe, expect, it } from "vitest";

import { OrderStatus, PaymentMethod } from "@/types/order.types";
import {
  ORDER_STATUS_META,
  ORDER_STATUSES,
  PAYMENT_METHOD_META,
  PAYMENT_METHODS,
} from "@/utils/constants/order.constants";

describe("ORDER_STATUS_META", () => {
  it("covers all 7 backend statuses in workflow order", () => {
    expect(ORDER_STATUSES).toEqual([
      "pending",
      "confirmed",
      "preparing",
      "ready_for_delivery",
      "delivering",
      "completed",
      "cancelled",
    ]);
    expect(Object.keys(ORDER_STATUS_META)).toHaveLength(7);
  });

  it.each([
    [OrderStatus.PENDING, "status.order.pending", "processing"],
    [OrderStatus.CONFIRMED, "status.order.confirmed", "info"],
    [OrderStatus.PREPARING, "status.order.preparing", "warning"],
    [OrderStatus.READY_FOR_DELIVERY, "status.order.ready", "warning"],
    [OrderStatus.DELIVERING, "status.order.delivering", "warning"],
    [OrderStatus.COMPLETED, "status.order.completed", "success"],
    [OrderStatus.CANCELLED, "status.order.cancelled", "danger"],
  ])("maps %s to %s / %s", (status, labelKey, tone) => {
    expect(ORDER_STATUS_META[status]).toEqual({ labelKey, tone });
  });
});

describe("PAYMENT_METHOD_META", () => {
  it("lists every payment method", () => {
    expect(PAYMENT_METHODS).toEqual(["card_online", "card_on_delivery", "cash"]);
  });

  it.each([
    [PaymentMethod.CARD_ONLINE, "status.payment.cardOnline"],
    [PaymentMethod.CARD_ON_DELIVERY, "status.payment.cardOnDelivery"],
    [PaymentMethod.CASH, "status.payment.cash"],
  ])("maps %s to %s with an icon", (method, labelKey) => {
    expect(PAYMENT_METHOD_META[method].labelKey).toBe(labelKey);
    expect(PAYMENT_METHOD_META[method].icon).toMatch(/^pi pi-/);
  });
});
