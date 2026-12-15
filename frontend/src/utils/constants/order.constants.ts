import type { MessageKey } from "@/locales/en";
import {
  DeliveryType,
  type NextOrderStatus,
  OrderStatus,
  PaymentMethod,
} from "@/types/order.types";
import type { StatusTone } from "@/types/ui.types";

interface OrderStatusMeta {
  labelKey: MessageKey;
  tone: StatusTone;
}

interface PaymentMethodMeta {
  labelKey: MessageKey;
  icon: string;
}

export type ProgressStepState = "done" | "current" | "upcoming";

export interface ProgressStep {
  status: OrderStatus;
  labelKey: MessageKey;
}

export const ORDER_STATUS_META: Record<OrderStatus, OrderStatusMeta> = {
  [OrderStatus.PENDING]: { labelKey: "status.order.pending", tone: "processing" },
  [OrderStatus.CONFIRMED]: { labelKey: "status.order.confirmed", tone: "info" },
  [OrderStatus.PREPARING]: { labelKey: "status.order.preparing", tone: "warning" },
  [OrderStatus.READY_FOR_DELIVERY]: { labelKey: "status.order.ready", tone: "warning" },
  [OrderStatus.DELIVERING]: { labelKey: "status.order.delivering", tone: "warning" },
  [OrderStatus.COMPLETED]: { labelKey: "status.order.completed", tone: "success" },
  [OrderStatus.CANCELLED]: { labelKey: "status.order.cancelled", tone: "danger" },
};

export const ORDER_STATUSES = Object.values(OrderStatus);

export const ORDER_SUMMARY_VISIBLE_ITEMS = 3;

export const MY_ORDERS_PAGE_SIZE = 10;

export const RECENT_ORDERS_LIMIT = 5;

export const PENDING_ORDERS_REFETCH_MS = 60_000;

export const ORDER_POLL_INTERVAL_MS = 30_000;

export const CART_CLEAR_REFETCH_DELAY_MS = 1000;

export const FINAL_ORDER_STATUSES: ReadonlySet<OrderStatus> = new Set([
  OrderStatus.COMPLETED,
  OrderStatus.CANCELLED,
]);

export const DELIVERY_PROGRESS_STEPS: readonly ProgressStep[] = [
  { status: OrderStatus.CONFIRMED, labelKey: "status.progress.confirmed" },
  { status: OrderStatus.PREPARING, labelKey: "status.progress.preparing" },
  { status: OrderStatus.READY_FOR_DELIVERY, labelKey: "status.progress.ready" },
  { status: OrderStatus.DELIVERING, labelKey: "status.progress.outForDelivery" },
  { status: OrderStatus.COMPLETED, labelKey: "status.progress.delivered" },
];

export const PICKUP_PROGRESS_STEPS: readonly ProgressStep[] = [
  { status: OrderStatus.CONFIRMED, labelKey: "status.progress.confirmed" },
  { status: OrderStatus.PREPARING, labelKey: "status.progress.preparing" },
  { status: OrderStatus.READY_FOR_DELIVERY, labelKey: "status.progress.readyForPickup" },
  { status: OrderStatus.COMPLETED, labelKey: "status.progress.pickedUp" },
];

export const PAYMENT_METHOD_META: Record<PaymentMethod, PaymentMethodMeta> = {
  [PaymentMethod.CARD_ONLINE]: { labelKey: "status.payment.cardOnline", icon: "pi pi-credit-card" },
  [PaymentMethod.CARD_ON_DELIVERY]: { labelKey: "status.payment.cardOnDelivery", icon: "pi pi-wallet" },
  [PaymentMethod.CASH]: { labelKey: "status.payment.cash", icon: "pi pi-money-bill" },
};

export const PAYMENT_METHODS = Object.values(PaymentMethod);

export const DELIVERY_TYPE_LABEL_KEYS: Record<DeliveryType, MessageKey> = {
  [DeliveryType.DELIVERY]: "status.delivery.delivery",
  [DeliveryType.PICKUP]: "status.delivery.pickup",
};

export const DELIVERY_TYPES = Object.values(DeliveryType);

export const ADMIN_ORDERS_PAGE_SIZE = 10;

export const CUSTOMER_ORDERS_PAGE_SIZE = 5;

export const NEXT_ORDER_STATUSES: Record<OrderStatus, readonly NextOrderStatus[]> = {
  [OrderStatus.PENDING]: [OrderStatus.CONFIRMED, OrderStatus.CANCELLED],
  [OrderStatus.CONFIRMED]: [OrderStatus.PREPARING, OrderStatus.CANCELLED],
  [OrderStatus.PREPARING]: [OrderStatus.READY_FOR_DELIVERY],
  [OrderStatus.READY_FOR_DELIVERY]: [OrderStatus.DELIVERING],
  [OrderStatus.DELIVERING]: [OrderStatus.COMPLETED],
  [OrderStatus.COMPLETED]: [],
  [OrderStatus.CANCELLED]: [],
};

export const PICKUP_NEXT_ORDER_STATUSES: Partial<Record<OrderStatus, readonly NextOrderStatus[]>> =
  {
    [OrderStatus.READY_FOR_DELIVERY]: [OrderStatus.COMPLETED],
  };

export const ORDER_STATUS_ACTION_LABEL_KEYS: Record<NextOrderStatus, MessageKey> = {
  [OrderStatus.CONFIRMED]: "status.action.confirm",
  [OrderStatus.PREPARING]: "status.action.prepare",
  [OrderStatus.READY_FOR_DELIVERY]: "status.action.ready",
  [OrderStatus.DELIVERING]: "status.action.deliver",
  [OrderStatus.COMPLETED]: "status.action.complete",
  [OrderStatus.CANCELLED]: "status.action.cancel",
};

export const PICKUP_ORDER_STATUS_ACTION_LABEL_KEYS: Partial<Record<NextOrderStatus, MessageKey>> =
  {
    [OrderStatus.READY_FOR_DELIVERY]: "status.action.readyForPickup",
    [OrderStatus.COMPLETED]: "status.action.pickedUp",
  };
