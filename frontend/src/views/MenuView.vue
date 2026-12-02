<script setup lang="ts">
import { storeToRefs } from "pinia";
import { computed, watch } from "vue";

import BaseButton from "@/components/base/BaseButton.vue";
import BaseEmptyState from "@/components/base/BaseEmptyState.vue";
import BasePagination from "@/components/base/BasePagination.vue";
import MenuSearchBar from "@/components/pizza/MenuSearchBar.vue";
import PizzaGrid from "@/components/pizza/PizzaGrid.vue";
import { useAddToCart } from "@/composables/cart/useAddToCart";
import { useMenuFilters } from "@/composables/catalog/useMenuFilters";
import { useAppToast } from "@/composables/common/useAppToast";
import { usePagedList } from "@/composables/common/usePagedList";
import { usePizzasStore } from "@/stores/pizzas";
import type { Pizza } from "@/types/pizza.types";
import { MENU_PAGE_SIZE } from "@/utils/constants/pizza.constants";
import { formatCount } from "@/utils/format";
import { logError } from "@/utils/logger";

const { showSuccess } = useAppToast();

const { searchInput, search, page, clearSearch } = useMenuFilters();

const pizzasStore = usePizzasStore();
const { page: pizzaPage, isListLoading, listError, catalogTotal } = storeToRefs(pizzasStore);

function loadPizzas(): Promise<void> {
  return pizzasStore.fetchList({ page: page.value, limit: MENU_PAGE_SIZE, search: search.value });
}

watch([page, search], loadPizzas, { immediate: true });
pizzasStore.fetchCatalogTotal().catch(logError("Menu catalog total load"));

const {
  rows: pizzas,
  total,
  totalPages,
  isPending,
  isLoaded,
  hasLoadError,
  isEmpty,
} = usePagedList({ page: pizzaPage, isLoading: isListLoading, error: listError });
const resultsCaption = computed(() => `${formatCount(total.value, "result")} for “${search.value}”`);

const { cartQuantities, addingPizzaIds, addToCart } = useAddToCart();

async function handleAddToCart(pizza: Pizza): Promise<void> {
  if (await addToCart(pizza)) {
    showSuccess(`Added ${pizza.name}`);
  }
}
</script>

<template>
  <section class="flex flex-col gap-6">
    <header class="flex flex-col gap-2">
      <h1 class="text-page-title">Our Menu</h1>
      <p v-if="catalogTotal !== null" class="text-muted-foreground" data-test="menu-subtitle">
        {{ catalogTotal }} artisan pizzas, handcrafted fresh every day.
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
      title="Couldn't load the menu"
      description="Please check your connection and try again."
    >
      <template #actions>
        <BaseButton variant="secondary" label="Try again" @click="loadPizzas" />
      </template>
    </BaseEmptyState>

    <BaseEmptyState
      v-else-if="isEmpty && search"
      icon="pi pi-search"
      title="No pizzas found"
      description="Try a different search term."
    >
      <template #actions>
        <BaseButton variant="secondary" label="Clear search" @click="clearSearch" />
      </template>
    </BaseEmptyState>

    <BaseEmptyState
      v-else-if="isEmpty"
      icon="pi pi-inbox"
      title="No pizzas yet"
      description="Our menu is being prepared. Check back soon."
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
