import { type Ref, ref } from "vue";
import { useI18n } from "vue-i18n";

import { useAction } from "@/composables/common/useAction";
import { useAppToast } from "@/composables/common/useAppToast";
import { useConfirmDanger } from "@/composables/common/useConfirmDanger";
import { useAllOrdersStore } from "@/stores/all-orders";
import { type NextOrderStatus, type Order, OrderStatus } from "@/types/order.types";
import { shortId } from "@/utils/format";
import { logError } from "@/utils/logger";

interface OrderDetailsOptions {
  onStatusChanged?: () => Promise<void>;
}

interface OrderDetails {
  selectedOrder: Ref<Order | null>;
  detailsVisible: Ref<boolean>;
  updating: () => boolean;
  openOrder: (order: Order) => void;
  changeStatus: (nextStatus: NextOrderStatus) => Promise<void>;
}

export function useOrderDetails({ onStatusChanged }: OrderDetailsOptions = {}): OrderDetails {
  const { t } = useI18n();
  const { showSuccess, showError } = useAppToast();
  const confirmDanger = useConfirmDanger();
  const allOrders = useAllOrdersStore();
  const { run: updateStatus, isRunning: updating } = useAction(allOrders.updateStatus);

  const selectedOrder = ref<Order | null>(null);
  const detailsVisible = ref(false);

  function openOrder(order: Order): void {
    selectedOrder.value = order;
    detailsVisible.value = true;
  }

  async function applyStatus(order: Order, nextStatus: NextOrderStatus): Promise<void> {
    selectedOrder.value = await updateStatus(order.id, nextStatus);
    showSuccess(t("orders.statusUpdate.success"));
    onStatusChanged?.().catch(logError("Orders refresh after status change"));
  }

  async function changeStatus(nextStatus: NextOrderStatus): Promise<void> {
    const order = selectedOrder.value;
    if (!order) {
      return;
    }
    if (nextStatus === OrderStatus.CANCELLED) {
      confirmDanger({
        title: t("orders.statusUpdate.cancelTitle"),
        message: t("orders.statusUpdate.cancelMessage", { id: shortId(order.id) }),
        confirmLabel: t("orders.statusUpdate.cancelConfirm"),
        cancelLabel: t("orders.statusUpdate.keep"),
        errorSummary: t("orders.statusUpdate.error"),
        onConfirm: () => applyStatus(order, nextStatus),
      });
      return;
    }
    try {
      await applyStatus(order, nextStatus);
    } catch (error) {
      showError(error, t("orders.statusUpdate.error"));
    }
  }

  return { selectedOrder, detailsVisible, updating, openOrder, changeStatus };
}
