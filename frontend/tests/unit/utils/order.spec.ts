import { describe, expect, it } from "vitest";

import { DeliveryType, type NextOrderStatus, type OrderStatus } from "@/types/order.types";
import { ORDER_STATUSES, type ProgressStepState } from "@/utils/constants/order.constants";
import {
  countOrderItems,
  getNextStatuses,
  getProgressSteps,
  getStatusActionLabelKey,
  getStepState,
  isFinalOrderStatus,
  summarizeOrderItems,
} from "@/utils/order";

const items = (count: number) =>
  Array.from({ length: count }, (_, index) => ({
    pizzaName: `P${String(index + 1)}`,
    quantity: 1,
  }));

describe("summarizeOrderItems", () => {
  it.each([
    [0, "", 0],
    [1, "P1 ×1", 0],
    [3, "P1 ×1, P2 ×1, P3 ×1", 0],
    [4, "P1 ×1, P2 ×1, P3 ×1", 1],
    [6, "P1 ×1, P2 ×1, P3 ×1", 3],
  ])("summarises %i items", (count, visibleItems, hiddenCount) => {
    expect(summarizeOrderItems(items(count))).toEqual({ visibleItems, hiddenCount });
  });

  it("includes the quantities", () => {
    expect(summarizeOrderItems([{ pizzaName: "Diavola", quantity: 3 }])).toEqual({
      visibleItems: "Diavola ×3",
      hiddenCount: 0,
    });
  });

  it("respects a custom visible limit", () => {
    expect(summarizeOrderItems(items(3), 1)).toEqual({ visibleItems: "P1 ×1", hiddenCount: 2 });
  });
});

describe("isFinalOrderStatus", () => {
  it("treats only completed and cancelled as final", () => {
    expect(ORDER_STATUSES.filter((status) => isFinalOrderStatus(status))).toEqual([
      "completed",
      "cancelled",
    ]);
  });
});

const statesFor = (delivery: DeliveryType, status: OrderStatus): ProgressStepState[] =>
  getProgressSteps(delivery).map((step) => getStepState(step, status));

describe("getProgressSteps", () => {
  it("has five steps for delivery ending in Delivered", () => {
    expect(getProgressSteps(DeliveryType.DELIVERY)).toEqual([
      { status: "confirmed", labelKey: "status.progress.confirmed" },
      { status: "preparing", labelKey: "status.progress.preparing" },
      { status: "ready_for_delivery", labelKey: "status.progress.ready" },
      { status: "delivering", labelKey: "status.progress.outForDelivery" },
      { status: "completed", labelKey: "status.progress.delivered" },
    ]);
  });

  it("skips Out for delivery for pickup and ends in Picked up", () => {
    expect(getProgressSteps(DeliveryType.PICKUP)).toEqual([
      { status: "confirmed", labelKey: "status.progress.confirmed" },
      { status: "preparing", labelKey: "status.progress.preparing" },
      { status: "ready_for_delivery", labelKey: "status.progress.readyForPickup" },
      { status: "completed", labelKey: "status.progress.pickedUp" },
    ]);
  });
});

describe("getStepState", () => {
  it.each<[OrderStatus, ProgressStepState[]]>([
    ["pending", ["upcoming", "upcoming", "upcoming", "upcoming", "upcoming"]],
    ["confirmed", ["current", "upcoming", "upcoming", "upcoming", "upcoming"]],
    ["preparing", ["done", "current", "upcoming", "upcoming", "upcoming"]],
    ["ready_for_delivery", ["done", "done", "current", "upcoming", "upcoming"]],
    ["delivering", ["done", "done", "done", "current", "upcoming"]],
    ["completed", ["done", "done", "done", "done", "done"]],
    ["cancelled", ["upcoming", "upcoming", "upcoming", "upcoming", "upcoming"]],
  ])("maps the delivery steps for %s", (status, expected) => {
    expect(statesFor(DeliveryType.DELIVERY, status)).toEqual(expected);
  });

  it.each<[OrderStatus, ProgressStepState[]]>([
    ["pending", ["upcoming", "upcoming", "upcoming", "upcoming"]],
    ["ready_for_delivery", ["done", "done", "current", "upcoming"]],
    ["delivering", ["done", "done", "done", "upcoming"]],
    ["completed", ["done", "done", "done", "done"]],
  ])("maps the pickup steps for %s", (status, expected) => {
    expect(statesFor(DeliveryType.PICKUP, status)).toEqual(expected);
  });
});

describe("getNextStatuses", () => {
  it.each<[OrderStatus, NextOrderStatus[], NextOrderStatus[]]>([
    ["pending", ["confirmed", "cancelled"], ["confirmed", "cancelled"]],
    ["confirmed", ["preparing", "cancelled"], ["preparing", "cancelled"]],
    ["preparing", ["ready_for_delivery"], ["ready_for_delivery"]],
    ["ready_for_delivery", ["delivering"], ["completed"]],
    ["delivering", ["completed"], ["completed"]],
    ["completed", [], []],
    ["cancelled", [], []],
  ])("moves %s to %j for delivery and %j for pickup", (status, forDelivery, forPickup) => {
    expect(getNextStatuses(status, DeliveryType.DELIVERY)).toEqual(forDelivery);
    expect(getNextStatuses(status, DeliveryType.PICKUP)).toEqual(forPickup);
  });
});

describe("getStatusActionLabelKey", () => {
  it.each<[NextOrderStatus, string, string]>([
    ["confirmed", "status.action.confirm", "status.action.confirm"],
    ["preparing", "status.action.prepare", "status.action.prepare"],
    ["ready_for_delivery", "status.action.ready", "status.action.readyForPickup"],
    ["delivering", "status.action.deliver", "status.action.deliver"],
    ["completed", "status.action.complete", "status.action.pickedUp"],
    ["cancelled", "status.action.cancel", "status.action.cancel"],
  ])("labels %s as %s / %s", (status, deliveryKey, pickupKey) => {
    expect(getStatusActionLabelKey(status, DeliveryType.DELIVERY)).toBe(deliveryKey);
    expect(getStatusActionLabelKey(status, DeliveryType.PICKUP)).toBe(pickupKey);
  });
});

describe("countOrderItems", () => {
  it("adds up the quantities", () => {
    expect(countOrderItems([{ quantity: 2 }, { quantity: 3 }])).toBe(5);
  });

  it("is zero for no items", () => {
    expect(countOrderItems([])).toBe(0);
  });
});
