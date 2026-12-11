<script setup lang="ts">
interface BaseImageDropZoneEmits {
  drop: [event: DragEvent];
}

const emit = defineEmits<BaseImageDropZoneEmits>();

const dragging = defineModel<boolean>("dragging", { required: true });
</script>

<template>
  <div
    :class="[
      'flex flex-col items-center justify-center gap-2 rounded-xl border-2 border-dashed px-4 text-center transition-colors',
      dragging ? 'border-primary bg-primary/5' : 'border-border bg-card-subtle',
    ]"
    @dragenter.prevent="dragging = true"
    @dragover.prevent="dragging = true"
    @dragleave.prevent="dragging = false"
    @drop.prevent="emit('drop', $event)"
  >
    <slot />
  </div>
</template>
