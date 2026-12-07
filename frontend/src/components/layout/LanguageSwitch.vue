<script setup lang="ts">
import Menu from "primevue/menu";
import type { MenuItem } from "primevue/menuitem";
import { computed, ref, useId, useTemplateRef } from "vue";

import type { Locale, LocaleOption } from "@/types/locale.types";
import { LANGUAGE_MENU_LABEL } from "@/utils/constants/locale.constants";

interface LanguageSwitchProps {
  options: readonly LocaleOption[];
}

const { options } = defineProps<LanguageSwitchProps>();
const locale = defineModel<Locale>({ required: true });

const menu = useTemplateRef<InstanceType<typeof Menu>>("menu");
const menuId = useId();
const isOpen = ref(false);

const currentCode = computed(
  () => options.find((option) => option.value === locale.value)?.code ?? locale.value.toUpperCase()
);

const items = computed<MenuItem[]>(() => [
  {
    label: LANGUAGE_MENU_LABEL,
    items: options.map(
      (option): MenuItem => ({
        key: option.value,
        label: option.label,
        command: (): void => {
          locale.value = option.value;
        },
      })
    ),
  },
]);

function optionOf(item: MenuItem): LocaleOption | undefined {
  return options.find((option) => option.value === item.key);
}

function isActive(item: MenuItem): boolean {
  return item.key === locale.value;
}

function toggle(event: MouseEvent): void {
  menu.value?.toggle(event);
}
</script>

<template>
  <div class="inline-block" data-test="language-switch">
    <button
      type="button"
      aria-haspopup="menu"
      :aria-expanded="isOpen"
      :aria-controls="menuId"
      :aria-label="`Language: ${currentCode}`"
      data-test="language-trigger"
      class="inline-flex h-10 cursor-pointer items-center gap-1.5 rounded-control border border-border bg-card px-3 text-foreground transition-colors hover:bg-muted focus-visible:ring-2 focus-visible:ring-ring focus-visible:outline-none"
      @click="toggle"
    >
      <i class="pi pi-globe text-muted-foreground" aria-hidden="true" />
      <span class="text-sm font-semibold" data-test="language-code">{{ currentCode }}</span>
      <i
        :class="[
          'pi pi-chevron-down text-xs text-muted-foreground transition-transform',
          { 'rotate-180': isOpen },
        ]"
        aria-hidden="true"
        data-test="language-chevron"
      />
    </button>

    <Menu
      :id="menuId"
      ref="menu"
      :model="items"
      popup
      :pt="{
        root: {
          class: 'mt-2 w-52 min-w-52 rounded-lg border border-border bg-popover py-1.5 shadow-lg',
        },
        list: { class: 'gap-0 p-0' },
        submenuLabel: { class: 'bg-transparent px-3 py-1.5 text-table-head' },
        itemContent: { class: 'rounded-none' },
      }"
      @show="isOpen = true"
      @hide="isOpen = false"
    >
      <template #item="{ item, props: itemProps }">
        <a
          v-bind="itemProps.action"
          :aria-current="isActive(item) ? 'true' : undefined"
          :data-test="`language-option-${String(item.key)}`"
          :class="[
            'flex cursor-pointer items-center justify-between px-3 py-2 text-sm',
            isActive(item)
              ? 'bg-primary/10 font-semibold text-primary-hover'
              : 'text-foreground',
          ]"
        >
          <span>{{ item.label }}</span>
          <span class="flex items-center gap-1.5">
            <span :class="['text-xs font-semibold', { 'text-muted-foreground': !isActive(item) }]">
              {{ optionOf(item)?.code }}
            </span>
            <i v-if="isActive(item)" class="pi pi-check text-sm text-primary" aria-hidden="true" />
          </span>
        </a>
      </template>
    </Menu>
  </div>
</template>
