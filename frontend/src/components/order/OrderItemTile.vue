<script setup lang="ts">
import { ref, watch } from "vue";

import PizzaIcon from "@/components/icon/PizzaIcon.vue";
import { toMediaUrl } from "@/utils/media";

interface OrderItemTileProps {
  image?: string | null;
  size?: "sm" | "md";
}

const { image = null, size = "md" } = defineProps<OrderItemTileProps>();

const hasLoadFailed = ref(false);

watch(
  () => image,
  () => {
    hasLoadFailed.value = false;
  }
);
</script>

<template>
  <img
    v-if="image && !hasLoadFailed"
    :src="toMediaUrl(image)"
    alt=""
    :class="[
      'shrink-0 rounded-xl bg-card-subtle object-cover',
      size === 'sm' ? 'size-10' : 'size-14',
    ]"
    data-test="order-item-image"
    @error="hasLoadFailed = true"
  />
  <span
    v-else
    :class="[
      'flex shrink-0 items-center justify-center rounded-xl bg-card-subtle text-muted-foreground',
      size === 'sm' ? 'size-10' : 'size-14',
    ]"
    data-test="order-item-placeholder"
  >
    <PizzaIcon :class="size === 'sm' ? 'size-5' : 'size-6'" />
  </span>
</template>
