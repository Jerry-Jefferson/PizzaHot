<script setup lang="ts">
import { storeToRefs } from "pinia";
import Column from "primevue/column";
import Skeleton from "primevue/skeleton";
import { computed } from "vue";
import { useI18n } from "vue-i18n";

import AdminOrderDetailsModal from "@/components/admin/AdminOrderDetailsModal.vue";
import AdminPageHeader from "@/components/admin/AdminPageHeader.vue";
import AdminTable from "@/components/admin/AdminTable.vue";
import OrderFilters from "@/components/admin/OrderFilters.vue";
import TableActionButtons from "@/components/admin/TableActionButtons.vue";
import BaseButton from "@/components/base/BaseButton.vue";
import BaseEmptyState from "@/components/base/BaseEmptyState.vue";
import BasePagination from "@/components/base/BasePagination.vue";
import BaseStatusBadge from "@/components/base/BaseStatusBadge.vue";
import OrderStatusBadge from "@/components/order/OrderStatusBadge.vue";
import { useFormat } from "@/composables/common/useFormat";
import { usePagedList } from "@/composables/common/usePagedList";
import { useOrderCustomers } from "@/composables/orders/useOrderCustomers";
import { useOrderDetails } from "@/composables/orders/useOrderDetails";
import { useOrderFilters } from "@/composables/orders/useOrderFilters";
import { useAllOrdersStore } from "@/stores/all-orders";
import type { Order } from "@/types/order.types";
import { DELIVERY_TYPE_LABELS, PAYMENT_METHOD_META } from "@/utils/constants/order.constants";
import { shortId } from "@/utils/format";
import { logError } from "@/utils/logger";
import { getCustomerLabel } from "@/utils/user";

const { formatDateTime, formatPrice } = useFormat();

const { t } = useI18n();

const { status, delivery, paymentMethod, page, hasFilters, searchQuery, clearFilters } =
  useOrderFilters();

const allOrders = useAllOrdersStore();
const { totalCount } = storeToRefs(allOrders);

const {
  rows: orders,
  totalPages,
  isPending,
  hasLoadError,
  reload: loadOrders,
} = usePagedList({
  query: () => searchQuery.value,
  fetch: allOrders.search,
  page: () => allOrders.searchResult,
  isLoading: () => allOrders.isSearchLoading,
  error: () => allOrders.searchError,
});
allOrders.fetchTotalCount().catch(logError("Orders total count load"));

const { selectedOrder, detailsVisible, updating, openOrder, changeStatus } = useOrderDetails({
  onStatusChanged: loadOrders,
});

const { customerOf } = useOrderCustomers(() =>
  selectedOrder.value ? [...orders.value, selectedOrder.value] : orders.value
);

const subtitle = computed(() => {
  const total = totalCount.value;
  if (total === null) {
    return undefined;
  }
  return t("admin.orders.totalCount", total);
});
</script>

<template>
  <section class="flex flex-col gap-6">
    <AdminPageHeader title="Orders" :subtitle="subtitle" />

    <OrderFilters
      v-model:status="status"
      v-model:delivery="delivery"
      v-model:payment-method="paymentMethod"
    />

    <BaseEmptyState
      v-if="hasLoadError"
      icon="pi pi-exclamation-circle"
      title="Couldn't load orders"
      description="Please check your connection and try again."
    >
      <template #actions>
        <BaseButton variant="secondary" label="Try again" @click="loadOrders" />
      </template>
    </BaseEmptyState>

    <template v-else>
      <AdminTable :rows="orders" data-key="id" :loading="isPending">
        <Column header="Order ID">
          <template #body="{ data }: { data: Order }">
            <span class="font-mono text-sm whitespace-nowrap" data-test="order-id">
              {{ shortId(data.id) }}
            </span>
          </template>
        </Column>
        <Column header="Customer">
          <template #body="{ data }: { data: Order }">
            <div
              v-if="getCustomerLabel(data.userId, customerOf(data)) !== undefined"
              class="flex min-w-0 flex-col"
            >
              <span class="font-medium text-foreground" data-test="order-customer-name">
                {{ getCustomerLabel(data.userId, customerOf(data)) }}
              </span>
              <span v-if="customerOf(data)" class="text-caption">
                {{ customerOf(data)?.email }}
              </span>
            </div>
            <Skeleton v-else width="8rem" height="1rem" />
          </template>
        </Column>
        <Column header="Date">
          <template #body="{ data }: { data: Order }">
            <span class="whitespace-nowrap text-muted-foreground">
              {{ formatDateTime(data.createdAt) }}
            </span>
          </template>
        </Column>
        <Column header="Total">
          <template #body="{ data }: { data: Order }">
            <span class="font-semibold whitespace-nowrap">{{ formatPrice(data.finalPrice) }}</span>
          </template>
        </Column>
        <Column header="Payment">
          <template #body="{ data }: { data: Order }">
            <span class="flex items-center gap-2 whitespace-nowrap">
              <i :class="PAYMENT_METHOD_META[data.paymentMethod].icon" aria-hidden="true" />
              {{ PAYMENT_METHOD_META[data.paymentMethod].label }}
            </span>
          </template>
        </Column>
        <Column header="Delivery">
          <template #body="{ data }: { data: Order }">
            <BaseStatusBadge>{{ DELIVERY_TYPE_LABELS[data.delivery] }}</BaseStatusBadge>
          </template>
        </Column>
        <Column header="Status">
          <template #body="{ data }: { data: Order }">
            <OrderStatusBadge :status="data.status" />
          </template>
        </Column>
        <Column header="" :pt="{ columnHeaderContent: { class: 'justify-end' } }">
          <template #body="{ data }: { data: Order }">
            <TableActionButtons
              :item-label="`order ${shortId(data.id)}`"
              :actions="['view']"
              @view="openOrder(data)"
            />
          </template>
        </Column>
        <template #empty>
          <BaseEmptyState
            v-if="hasFilters"
            icon="pi pi-filter-slash"
            title="No orders match these filters"
            description="Try a different combination."
          >
            <template #actions>
              <BaseButton variant="secondary" label="Clear filters" @click="clearFilters" />
            </template>
          </BaseEmptyState>
          <BaseEmptyState
            v-else
            icon="pi pi-receipt"
            title="No orders yet"
            description="New orders will show up here."
          />
        </template>
      </AdminTable>

      <BasePagination v-model:page="page" :total-pages="totalPages" />
    </template>

    <AdminOrderDetailsModal
      v-if="selectedOrder"
      v-model:visible="detailsVisible"
      :order="selectedOrder"
      :customer="customerOf(selectedOrder)"
      :updating="updating()"
      @change-status="changeStatus"
    />
  </section>
</template>
