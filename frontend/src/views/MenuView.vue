<script setup lang="ts">
import { storeToRefs } from "pinia";
import { computed } from "vue";
import { useI18n } from "vue-i18n";

import BaseButton from "@/components/base/BaseButton.vue";
import BaseEmptyState from "@/components/base/BaseEmptyState.vue";
import BasePagination from "@/components/base/BasePagination.vue";
import MenuSearchBar from "@/components/pizza/MenuSearchBar.vue";
import PizzaGrid from "@/components/pizza/PizzaGrid.vue";
import { useAddToCart } from "@/composables/cart/useAddToCart";
import { useAppToast } from "@/composables/common/useAppToast";
import { usePagedList } from "@/composables/common/usePagedList";
import { useSearchPageQuery } from "@/composables/common/useSearchPageQuery";
import { usePizzasStore } from "@/stores/pizzas";
import type { Pizza } from "@/types/pizza.types";
import { MENU_PAGE_SIZE } from "@/utils/constants/pizza.constants";
import { logError } from "@/utils/logger";

const { t } = useI18n();

const { showSuccess } = useAppToast();

const { searchInput, search, page, clearSearch } = useSearchPageQuery();

const pizzasStore = usePizzasStore();
const { catalogTotal } = storeToRefs(pizzasStore);

const {
  rows: pizzas,
  total,
  totalPages,
  isPending,
  isLoaded,
  hasLoadError,
  isEmpty,
  reload: loadPizzas,
} = usePagedList({
  query: () => ({ page: page.value, limit: MENU_PAGE_SIZE, search: search.value }),
  fetch: pizzasStore.fetchList,
  page: () => pizzasStore.page,
  isLoading: () => pizzasStore.isListLoading,
  error: () => pizzasStore.listError,
});
pizzasStore.fetchCatalogTotal().catch(logError("Menu catalog total load"));
const resultsCaption = computed(() => t("menu.resultsFor", { query: search.value }, total.value));

const { cartQuantities, addingPizzaIds, addToCart } = useAddToCart();

async function handleAddToCart(pizza: Pizza): Promise<void> {
  if (await addToCart(pizza)) {
    showSuccess(t("menu.added", { name: pizza.name }));
  }
}
</script>

<template>
  <section class="flex flex-col gap-6">
    <header class="flex flex-col gap-2">
      <h1 class="text-page-title">{{ t("menu.title") }}</h1>
      <p v-if="catalogTotal !== null" class="text-muted-foreground" data-test="menu-subtitle">
        {{ t("menu.subtitle", catalogTotal) }}
      </p>
    </header>

    <div class="flex flex-col gap-2 sm:max-w-md">
      <MenuSearchBar v-model="searchInput" />
      <p v-if="search && isLoaded" class="text-caption" data-test="search-caption">
        {{ resultsCaption }}
      </p>
    </div>

    <BaseEmptyState
      v-if="hasLoadError"
      icon="pi pi-exclamation-circle"
      :title="t('menu.loadError.title')"
      :description="t('common.loadErrorDescription')"
    >
      <template #actions>
        <BaseButton variant="secondary" :label="t('common.retry')" @click="loadPizzas" />
      </template>
    </BaseEmptyState>

    <BaseEmptyState
      v-else-if="isEmpty && search"
      icon="pi pi-search"
      :title="t('menu.noResults.title')"
      :description="t('menu.noResults.description')"
    >
      <template #actions>
        <BaseButton variant="secondary" :label="t('menu.search.clear')" @click="clearSearch" />
      </template>
    </BaseEmptyState>

    <BaseEmptyState
      v-else-if="isEmpty"
      icon="pi pi-inbox"
      :title="t('menu.empty.title')"
      :description="t('menu.empty.description')"
    />

    <template v-else>
      <PizzaGrid
        :pizzas="pizzas"
        :loading="isPending"
        :skeleton-count="MENU_PAGE_SIZE"
        :cart-quantities="cartQuantities"
        :adding-pizza-ids="addingPizzaIds"
        @add-to-cart="handleAddToCart"
      />
      <BasePagination v-model:page="page" :total-pages="totalPages" />
    </template>
  </section>
</template>
