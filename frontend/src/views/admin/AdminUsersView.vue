<script setup lang="ts">
import { storeToRefs } from "pinia";
import Column from "primevue/column";
import { computed, ref } from "vue";
import { useI18n } from "vue-i18n";

import AdminOrderDetailsModal from "@/components/admin/AdminOrderDetailsModal.vue";
import AdminPageHeader from "@/components/admin/AdminPageHeader.vue";
import AdminTable from "@/components/admin/AdminTable.vue";
import CustomerProfileModal from "@/components/admin/CustomerProfileModal.vue";
import TableActionButtons from "@/components/admin/TableActionButtons.vue";
import BaseAvatar from "@/components/base/BaseAvatar.vue";
import BaseButton from "@/components/base/BaseButton.vue";
import BaseEmptyState from "@/components/base/BaseEmptyState.vue";
import BaseInput from "@/components/base/BaseInput.vue";
import BasePagination from "@/components/base/BasePagination.vue";
import BaseStatusBadge from "@/components/base/BaseStatusBadge.vue";
import { useAppToast } from "@/composables/common/useAppToast";
import { useFormat } from "@/composables/common/useFormat";
import { usePagedList } from "@/composables/common/usePagedList";
import { useSearchPageQuery } from "@/composables/common/useSearchPageQuery";
import { useOrderDetails } from "@/composables/orders/useOrderDetails";
import { useUserOrdersStore } from "@/stores/user-orders";
import { useUsersStore } from "@/stores/users";
import type { User } from "@/types/user.types";
import { ROLE_META } from "@/utils/constants/user.constants";
import { logError } from "@/utils/logger";
import { toMediaUrl } from "@/utils/media";
import { getUserDisplayName } from "@/utils/user";

const { formatDate } = useFormat();

const { t } = useI18n();

const { showError } = useAppToast();
const { searchInput, search, page, clearSearch } = useSearchPageQuery();

const usersStore = useUsersStore();
const { customersCount } = storeToRefs(usersStore);

const {
  rows: users,
  totalPages,
  isPending,
  hasLoadError,
  reload: loadUsers,
} = usePagedList({
  query: () => ({ page: page.value, search: search.value }),
  fetch: usersStore.fetchList,
  page: () => usersStore.page,
  isLoading: () => usersStore.isListLoading,
  error: () => usersStore.listError,
});
usersStore.fetchCustomersCount().catch(logError("Customers count load"));

const subtitle = computed(() => {
  const total = customersCount.value;
  if (total === null) {
    return undefined;
  }
  return t("admin.users.totalCount", total);
});

const selectedUser = ref<User | null>(null);
const profileVisible = ref(false);

const userOrders = useUserOrdersStore();
const {
  orders: userOrderList,
  total: userOrderTotal,
  isListLoading: isUserOrdersLoading,
  listError: userOrdersError,
  hasMore: hasMoreUserOrders,
  isLoadingMore: isLoadingMoreUserOrders,
} = storeToRefs(userOrders);

function loadSelectedUserOrders(): Promise<void> {
  const userId = selectedUser.value?.id;
  return userId ? userOrders.fetchList(userId) : Promise.resolve();
}

const { selectedOrder, detailsVisible, updating, openOrder, changeStatus } = useOrderDetails();

function openProfile(user: User): void {
  selectedUser.value = user;
  profileVisible.value = true;
  loadSelectedUserOrders().catch(logError("Customer orders load"));
}

async function loadMoreOrders(): Promise<void> {
  try {
    await userOrders.fetchMore();
  } catch (error) {
    showError(error, t("admin.users.loadMoreError"));
  }
}
</script>

<template>
  <section class="flex flex-col gap-6">
    <AdminPageHeader :title="t('admin.users.title')" :subtitle="subtitle" />

    <div class="max-w-md">
      <BaseInput
        v-model="searchInput"
        type="search"
        icon="pi pi-search"
        :placeholder="t('admin.users.searchPlaceholder')"
        :aria-label="t('admin.users.searchLabel')"
        :class="{ 'border-primary/40': searchInput.trim() }"
      />
    </div>

    <BaseEmptyState
      v-if="hasLoadError"
      icon="pi pi-exclamation-circle"
      :title="t('admin.users.loadError')"
      :description="t('admin.common.loadErrorDescription')"
    >
      <template #actions>
        <BaseButton variant="secondary" :label="t('common.retry')" @click="loadUsers" />
      </template>
    </BaseEmptyState>

    <template v-else>
      <AdminTable :rows="users" data-key="id" :loading="isPending">
        <Column :header="t('admin.users.columns.user')">
          <template #body="{ data }: { data: User }">
            <div class="flex items-center gap-3">
              <BaseAvatar
                :name="data.name"
                :surname="data.surname"
                :email="data.email"
                :src="data.image ? toMediaUrl(data.image) : null"
                size="sm"
              />
              <span class="font-medium text-foreground" data-test="user-name">
                {{ getUserDisplayName(data) }}
              </span>
            </div>
          </template>
        </Column>
        <Column :header="t('admin.users.columns.email')">
          <template #body="{ data }: { data: User }">
            <span class="text-muted-foreground" data-test="user-email">{{ data.email }}</span>
          </template>
        </Column>
        <Column :header="t('admin.users.columns.role')">
          <template #body="{ data }: { data: User }">
            <BaseStatusBadge :tone="ROLE_META[data.role].tone" data-test="user-role">
              {{ t(ROLE_META[data.role].labelKey) }}
            </BaseStatusBadge>
          </template>
        </Column>
        <Column :header="t('admin.users.columns.verified')">
          <template #body="{ data }: { data: User }">
            <BaseStatusBadge
              :tone="data.isEmailVerified ? 'success' : 'processing'"
              dot
              data-test="user-verified"
            >
              {{ data.isEmailVerified ? t("admin.users.verified") : t("admin.users.notVerified") }}
            </BaseStatusBadge>
          </template>
        </Column>
        <Column :header="t('admin.users.columns.memberSince')">
          <template #body="{ data }: { data: User }">
            <span class="whitespace-nowrap text-muted-foreground">
              {{ formatDate(data.createdAt) }}
            </span>
          </template>
        </Column>
        <Column header="" :pt="{ columnHeaderContent: { class: 'justify-end' } }">
          <template #body="{ data }: { data: User }">
            <TableActionButtons
              :item-label="getUserDisplayName(data)"
              :actions="['view']"
              @view="openProfile(data)"
            />
          </template>
        </Column>
        <template #empty>
          <BaseEmptyState
            v-if="search"
            icon="pi pi-search"
            :title="t('admin.users.noMatchesTitle', { search })"
            :description="t('admin.users.noMatchesDescription')"
          >
            <template #actions>
              <BaseButton
                variant="secondary"
                :label="t('admin.common.clearSearch')"
                @click="clearSearch"
              />
            </template>
          </BaseEmptyState>
          <BaseEmptyState v-else icon="pi pi-users" :title="t('admin.users.emptyTitle')" />
        </template>
      </AdminTable>

      <BasePagination v-model:page="page" :total-pages="totalPages" />
    </template>

    <CustomerProfileModal
      v-if="selectedUser"
      v-model:visible="profileVisible"
      :user="selectedUser"
      :orders="userOrderList"
      :total-orders="userOrderTotal"
      :loading="isUserOrdersLoading"
      :error="userOrdersError !== null"
      :has-more="hasMoreUserOrders"
      :loading-more="isLoadingMoreUserOrders"
      @open-order="openOrder"
      @load-more="loadMoreOrders"
      @retry="loadSelectedUserOrders"
    />

    <AdminOrderDetailsModal
      v-if="selectedOrder"
      v-model:visible="detailsVisible"
      :order="selectedOrder"
      :customer="selectedUser"
      :updating="updating()"
      @change-status="changeStatus"
    />
  </section>
</template>
