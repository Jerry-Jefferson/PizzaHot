<script setup lang="ts">
import { storeToRefs } from "pinia";
import Column from "primevue/column";
import { computed } from "vue";
import { useI18n } from "vue-i18n";
import { useRouter } from "vue-router";

import AdminPageHeader from "@/components/admin/AdminPageHeader.vue";
import AdminTable from "@/components/admin/AdminTable.vue";
import TableActionButtons from "@/components/admin/TableActionButtons.vue";
import BaseButton from "@/components/base/BaseButton.vue";
import BaseEmptyState from "@/components/base/BaseEmptyState.vue";
import BasePagination from "@/components/base/BasePagination.vue";
import MenuSearchBar from "@/components/pizza/MenuSearchBar.vue";
import { useAppToast } from "@/composables/common/useAppToast";
import { useConfirmDanger } from "@/composables/common/useConfirmDanger";
import { useFormat } from "@/composables/common/useFormat";
import { usePagedList } from "@/composables/common/usePagedList";
import { useSearchPageQuery } from "@/composables/common/useSearchPageQuery";
import { usePizzasStore } from "@/stores/pizzas";
import type { Pizza } from "@/types/pizza.types";
import { ADMIN_PIZZAS_PAGE_SIZE } from "@/utils/constants/pizza.constants";
import { ROUTES } from "@/utils/constants/routes.constants";
import { logError } from "@/utils/logger";
import { toMediaUrl } from "@/utils/media";

const { formatPrice } = useFormat();

const { t } = useI18n();

const router = useRouter();
const { showSuccess } = useAppToast();
const confirmDanger = useConfirmDanger();

const { searchInput, search, page, clearSearch } = useSearchPageQuery();

const pizzasStore = usePizzasStore();
const { catalogTotal } = storeToRefs(pizzasStore);

const {
  rows: pizzas,
  totalPages,
  isPending,
  hasLoadError,
  reload: loadPizzas,
} = usePagedList({
  query: () => ({ page: page.value, limit: ADMIN_PIZZAS_PAGE_SIZE, search: search.value }),
  fetch: pizzasStore.fetchList,
  page: () => pizzasStore.page,
  isLoading: () => pizzasStore.isListLoading,
  error: () => pizzasStore.listError,
});
pizzasStore.fetchCatalogTotal().catch(logError("Admin catalog total load"));

const subtitle = computed(() => {
  const total = catalogTotal.value;
  if (total === null) {
    return undefined;
  }
  return t("admin.pizzas.totalCount", total);
});

function ingredientList(pizza: Pizza): string {
  return (pizza.ingredients ?? []).map((ingredient) => ingredient.name).join(", ");
}

async function goToNewPizza(): Promise<void> {
  await router.push({ name: ROUTES.ADMIN_PIZZAS_NEW.NAME });
}

async function goToEditPizza(pizza: Pizza): Promise<void> {
  await router.push({ name: ROUTES.ADMIN_PIZZAS_EDIT.NAME, params: { id: pizza.id } });
}

async function removePizza(pizza: Pizza): Promise<void> {
  const wasLastOnPage = pizzas.value.length === 1 && page.value > 1;
  await pizzasStore.deletePizza(pizza.id);
  if (wasLastOnPage) {
    page.value = page.value - 1;
  }
  showSuccess(t("admin.pizzas.deleted"));
}

function confirmDelete(pizza: Pizza): void {
  confirmDanger({
    title: t("admin.pizzas.deleteConfirm.title", { name: pizza.name }),
    message: t("admin.pizzas.deleteConfirm.message"),
    confirmLabel: t("admin.pizzas.deleteConfirm.confirm"),
    errorSummary: t("admin.pizzas.deleteConfirm.error"),
    onConfirm: () => removePizza(pizza),
  });
}
</script>

<template>
  <section class="flex flex-col gap-6">
    <AdminPageHeader :title="t('admin.pizzas.title')" :subtitle="subtitle">
      <template #actions>
        <BaseButton icon="pi pi-plus" :label="t('admin.pizzas.add')" @click="goToNewPizza" />
      </template>
    </AdminPageHeader>

    <div class="max-w-md">
      <MenuSearchBar v-model="searchInput" />
    </div>

    <BaseEmptyState
      v-if="hasLoadError"
      icon="pi pi-exclamation-circle"
      :title="t('admin.pizzas.loadError')"
      :description="t('admin.common.loadErrorDescription')"
    >
      <template #actions>
        <BaseButton variant="secondary" :label="t('common.retry')" @click="loadPizzas" />
      </template>
    </BaseEmptyState>

    <template v-else>
      <AdminTable :rows="pizzas" data-key="id" :loading="isPending">
        <Column :header="t('admin.pizzas.columns.pizza')">
          <template #body="{ data }: { data: Pizza }">
            <div class="flex items-center gap-3" data-test="pizza-row">
              <img
                :src="toMediaUrl(data.image)"
                alt=""
                class="size-12 shrink-0 rounded-lg bg-card-subtle object-cover"
              />
              <div class="flex min-w-0 flex-col">
                <span class="font-medium text-foreground" data-test="pizza-name">
                  {{ data.name }}
                </span>
                <span class="line-clamp-1 max-w-sm text-caption">{{ data.description }}</span>
              </div>
            </div>
          </template>
        </Column>
        <Column :header="t('admin.pizzas.columns.ingredients')">
          <template #body="{ data }: { data: Pizza }">
            <span
              class="block max-w-xs truncate text-muted-foreground"
              :title="ingredientList(data)"
              data-test="pizza-ingredients"
            >
              {{ ingredientList(data) || t("admin.common.emptyValue") }}
            </span>
          </template>
        </Column>
        <Column :header="t('admin.pizzas.columns.price')">
          <template #body="{ data }: { data: Pizza }">
            <span class="font-semibold whitespace-nowrap">{{ formatPrice(data.price) }}</span>
          </template>
        </Column>
        <Column
          :header="t('admin.pizzas.columns.actions')"
          :pt="{ columnHeaderContent: { class: 'justify-end' } }"
        >
          <template #body="{ data }: { data: Pizza }">
            <TableActionButtons
              :item-label="data.name"
              @edit="goToEditPizza(data)"
              @delete="confirmDelete(data)"
            />
          </template>
        </Column>
        <template #empty>
          <BaseEmptyState
            v-if="search"
            icon="pi pi-search"
            :title="t('admin.pizzas.noMatchesTitle', { search })"
            :description="t('admin.pizzas.noMatchesDescription')"
          >
            <template #actions>
              <BaseButton
                variant="secondary"
                :label="t('admin.common.clearSearch')"
                @click="clearSearch"
              />
            </template>
          </BaseEmptyState>
          <BaseEmptyState
            v-else
            icon="pi pi-box"
            :title="t('admin.pizzas.emptyTitle')"
            :description="t('admin.pizzas.emptyDescription')"
          />
        </template>
      </AdminTable>

      <BasePagination v-model:page="page" :total-pages="totalPages" />
    </template>
  </section>
</template>
