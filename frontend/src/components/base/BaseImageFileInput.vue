<script setup lang="ts">
import { useTemplateRef } from "vue";

import { ALLOWED_IMAGE_TYPES } from "@/utils/constants/limits.constants";

interface BaseImageFileInputEmits {
  change: [event: Event];
}

const emit = defineEmits<BaseImageFileInputEmits>();

const input = useTemplateRef<HTMLInputElement>("input");

function openPicker(): void {
  input.value?.click();
}

defineExpose({ openPicker });
</script>

<template>
  <input
    ref="input"
    type="file"
    class="sr-only"
    tabindex="-1"
    aria-hidden="true"
    :accept="ALLOWED_IMAGE_TYPES.join(',')"
    @change="emit('change', $event)"
  />
</template>
