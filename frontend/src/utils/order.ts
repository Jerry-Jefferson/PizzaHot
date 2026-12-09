import type { MessageKey } from "@/locales/en";
import {
  DeliveryType,
  type NextOrderStatus,
  type OrderItem,
  OrderStatus,
} from "@/types/order.types";
import {
  DELIVERY_PROGRESS_STEPS,
  FINAL_ORDER_STATUSES,
  NEXT_ORDER_STATUSES,
  ORDER_STATUS_ACTION_LABEL_KEYS,
  ORDER_STATUSES,
  ORDER_SUMMARY_VISIBLE_ITEMS,
  PICKUP_NEXT_ORDER_STATUSES,
  PICKUP_ORDER_STATUS_ACTION_LABEL_KEYS,
  PICKUP_PROGRESS_STEPS,
  type ProgressStep,
  type ProgressStepState,
} from "@/utils/constants/order.constants";

export interface OrderItemsSummary {
  visibleItems: string;
  hiddenCount: number;
}

export function summarizeOrderItems(
  items: Pick<OrderItem, "pizzaName" | "quantity">[],
  visibleLimit = ORDER_SUMMARY_VISIBLE_ITEMS
): OrderItemsSummary {
  const visibleItems = items
    .slice(0, visibleLimit)
    .map((item) => `${item.pizzaName} ×${String(item.quantity)}`)
    .join(", ");
  return { visibleItems, hiddenCount: Math.max(items.length - visibleLimit, 0) };
}

export function isFinalOrderStatus(status: OrderStatus): boolean {
  return FINAL_ORDER_STATUSES.has(status);
}

export function getProgressSteps(delivery: DeliveryType): readonly ProgressStep[] {
  return delivery === DeliveryType.DELIVERY ? DELIVERY_PROGRESS_STEPS : PICKUP_PROGRESS_STEPS;
}

export function getStepState(step: ProgressStep, status: OrderStatus): ProgressStepState {
  if (status === OrderStatus.PENDING || status === OrderStatus.CANCELLED) {
    return "upcoming";
  }
  if (status === OrderStatus.COMPLETED) {
    return "done";
  }
  const stepRank = ORDER_STATUSES.indexOf(step.status);
  const statusRank = ORDER_STATUSES.indexOf(status);
  if (stepRank < statusRank) {
    return "done";
  }
  return stepRank === statusRank ? "current" : "upcoming";
}

export function getNextStatuses(
  status: OrderStatus,
  delivery: DeliveryType
): readonly NextOrderStatus[] {
  const pickupOverride =
    delivery === DeliveryType.PICKUP ? PICKUP_NEXT_ORDER_STATUSES[status] : undefined;
  return pickupOverride ?? NEXT_ORDER_STATUSES[status];
}

export function getStatusActionLabelKey(
  status: NextOrderStatus,
  delivery: DeliveryType
): MessageKey {
  const pickupKey =
    delivery === DeliveryType.PICKUP ? PICKUP_ORDER_STATUS_ACTION_LABEL_KEYS[status] : undefined;
  return pickupKey ?? ORDER_STATUS_ACTION_LABEL_KEYS[status];
}

export function countOrderItems(items: Pick<OrderItem, "quantity">[]): number {
  return items.reduce((count, item) => count + item.quantity, 0);
}
