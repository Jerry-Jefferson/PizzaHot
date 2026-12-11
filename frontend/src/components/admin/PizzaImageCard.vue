<script setup lang="ts">
import { computed, useTemplateRef } from "vue";
import { useI18n } from "vue-i18n";

import BaseButton from "@/components/base/BaseButton.vue";
import BaseCard from "@/components/base/BaseCard.vue";
import BaseImageDropZone from "@/components/base/BaseImageDropZone.vue";
import BaseImageFileInput from "@/components/base/BaseImageFileInput.vue";
import { useImageFilePicker } from "@/composables/common/useImageFilePicker";
import { useObjectUrl } from "@/composables/common/useObjectUrl";
import { MAX_IMAGE_BYTES } from "@/utils/constants/limits.constants";

interface PizzaImageCardProps {
  currentImageUrl?: string | null;
  disabled?: boolean;
}

const { currentImageUrl = null, disabled } = defineProps<PizzaImageCardProps>();

const { t } = useI18n();

const maxImageMegabytes = MAX_IMAGE_BYTES / 1024 / 1024;

const file = defineModel<File | null>("file", { required: true });

const fileInput = useTemplateRef<InstanceType<typeof BaseImageFileInput>>("fileInput");
const previewUrl = useObjectUrl(file);
const { errorKey, isDragging, onFileChange, onDrop, clearError } = useImageFilePicker({
  onPick: (picked) => {
    file.value = picked;
  },
  isDisabled: () => disabled,
});

const shownImageUrl = computed(() => previewUrl.value ?? currentImageUrl);

function openPicker(): void {
  fileInput.value?.openPicker();
}

function removeSelection(): void {
  file.value = null;
  clearError();
}
</script>

<template>
  <BaseCard>
    <template #header>
      <h2 class="text-section-title">{{ t("admin.pizzaForm.image.title") }}</h2>
    </template>

    <BaseImageFileInput ref="fileInput" data-test="image-input" @change="onFileChange" />

    <div v-if="shownImageUrl" class="flex flex-col gap-3" @dragover.prevent @drop.prevent="onDrop">
      <img
        :src="shownImageUrl"
        :alt="t('admin.pizzaForm.image.previewAlt')"
        class="aspect-[4/3] w-full rounded-xl bg-card-subtle object-cover"
        data-test="image-preview"
      />
      <div class="flex items-center justify-between gap-3">
        <span v-if="file" class="truncate text-caption">{{ file.name }}</span>
        <button
          v-if="file"
          type="button"
          class="cursor-pointer text-sm font-medium text-primary hover:underline"
          :disabled="disabled"
          data-test="remove-image"
          @click="removeSelection"
        >
          {{ t("common.remove") }}
        </button>
        <BaseButton
          v-else
          variant="secondary"
          icon="pi pi-upload"
          :label="t('admin.pizzaForm.image.replace')"
          :disabled="disabled"
          @click="openPicker"
        />
      </div>
    </div>

    <BaseImageDropZone
      v-else
      v-model:dragging="isDragging"
      class="aspect-[4/3]"
      data-test="drop-zone"
      @drop="onDrop"
    >
      <i class="pi pi-cloud-upload text-3xl text-muted-foreground" aria-hidden="true" />
      <i18n-t
        scope="global"
        keypath="admin.pizzaForm.image.dropHint"
        tag="p"
        class="text-sm text-foreground"
      >
        <template #browse>
          <button
            type="button"
            class="cursor-pointer font-medium text-primary hover:underline"
            :disabled="disabled"
            @click="openPicker"
          >
            {{ t("admin.pizzaForm.image.browse") }}
          </button>
        </template>
      </i18n-t>
      <p class="text-caption">
        {{ t("common.imageUpload.requirements", { size: maxImageMegabytes }) }}
      </p>
    </BaseImageDropZone>

    <p v-if="errorKey" class="text-sm text-primary" role="alert" data-test="image-error">
      {{ t(errorKey, { size: maxImageMegabytes }) }}
    </p>
  </BaseCard>
</template>
