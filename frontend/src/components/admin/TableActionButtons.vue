<script setup lang="ts">
import { useI18n } from "vue-i18n";

import type { MessageKey } from "@/locales/en";

type TableAction = "view" | "edit" | "delete";

interface TableActionButtonsProps {
  itemLabel: string;
  actions?: TableAction[];
  disabled?: boolean;
}

interface TableActionButtonsEmits {
  view: [];
  edit: [];
  delete: [];
}

const {
  itemLabel,
  actions = ["edit", "delete"],
  disabled,
} = defineProps<TableActionButtonsProps>();
const emit = defineEmits<TableActionButtonsEmits>();

const { t } = useI18n();

const ACTION_META: Record<TableAction, { icon: string; labelKey: MessageKey }> = {
  view: { icon: "pi pi-eye", labelKey: "admin.table.view" },
  edit: { icon: "pi pi-pencil", labelKey: "admin.table.edit" },
  delete: { icon: "pi pi-trash", labelKey: "admin.table.delete" },
};

function trigger(action: TableAction): void {
  if (action === "view") {
    emit("view");
  } else if (action === "edit") {
    emit("edit");
  } else {
    emit("delete");
  }
}
</script>

<template>
  <div class="flex items-center justify-end gap-1">
    <button
      v-for="action in actions"
      :key="action"
      type="button"
      :aria-label="t(ACTION_META[action].labelKey, { item: itemLabel })"
      :data-test="`action-${action}`"
      :disabled="disabled"
      class="flex size-8 cursor-pointer items-center justify-center rounded-lg text-muted-foreground transition-colors hover:bg-muted hover:text-foreground disabled:cursor-not-allowed disabled:opacity-50"
      @click="trigger(action)"
    >
      <i :class="ACTION_META[action].icon" aria-hidden="true" />
    </button>
  </div>
</template>
