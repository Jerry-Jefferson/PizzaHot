<script setup lang="ts">
import { computed } from "vue";
import { useI18n } from "vue-i18n";
import { RouterLink } from "vue-router";

import BaseButton from "@/components/base/BaseButton.vue";
import { useFormat } from "@/composables/common/useFormat";
import type { Pizza } from "@/types/pizza.types";
import { ROUTES } from "@/utils/constants/routes.constants";
import { toMediaUrl } from "@/utils/media";

interface PizzaCardProps {
  pizza: Pizza;
  cartQuantity?: number;
  adding?: boolean;
}

interface PizzaCardEmits {
  addToCart: [pizza: Pizza];
}

const { pizza, cartQuantity = 0, adding } = defineProps<PizzaCardProps>();
const emit = defineEmits<PizzaCardEmits>();

const { t } = useI18n();
const { formatPrice } = useFormat();

const ingredientNames = computed(
  () => pizza.ingredients?.map((ingredient) => ingredient.name).join(", ") ?? ""
);
const isInCart = computed(() => cartQuantity > 0);
</script>

<template>
  <article
    class="flex flex-col overflow-hidden rounded-card border border-border bg-card text-card-foreground shadow-card"
  >
    <RouterLink
      :to="{ name: ROUTES.PIZZA_DETAILS.NAME, params: { id: pizza.id } }"
      class="group flex flex-col gap-4 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
    >
      <img
        :src="toMediaUrl(pizza.image)"
        :alt="pizza.name"
        loading="lazy"
        class="aspect-[16/9] w-full bg-card-subtle object-cover"
      />
      <div class="flex items-start justify-between gap-3 px-5">
        <h3 class="text-card-title transition-colors group-hover:text-primary">
          {{ pizza.name }}
        </h3>
        <span class="shrink-0 font-semibold" data-test="pizza-price">
          {{ formatPrice(pizza.price) }}
        </span>
      </div>
    </RouterLink>

    <div class="flex flex-1 flex-col gap-2 px-5 pt-2">
      <p class="line-clamp-2 text-sm text-muted-foreground">{{ pizza.description }}</p>
      <p v-if="ingredientNames" class="text-caption" data-test="pizza-ingredients">
        {{ ingredientNames }}
      </p>
    </div>

    <footer class="px-5 pt-4 pb-5">
      <BaseButton
        size="sm"
        block
        :variant="isInCart ? 'secondary' : 'primary'"
        :icon="isInCart ? 'pi pi-check' : 'pi pi-shopping-cart'"
        :label="isInCart ? t('pizza.inCart', { count: cartQuantity }) : t('pizza.addToCart')"
        :loading="adding"
        :aria-label="t('pizza.addNamedToCart', { name: pizza.name })"
        @click="emit('addToCart', pizza)"
      />
    </footer>
  </article>
</template>
