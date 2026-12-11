<script setup lang="ts">
import Slider from "primevue/slider";
import { computed, ref, useTemplateRef, watch } from "vue";
import { useI18n } from "vue-i18n";

import BaseAvatar from "@/components/base/BaseAvatar.vue";
import BaseButton from "@/components/base/BaseButton.vue";
import BaseImageDropZone from "@/components/base/BaseImageDropZone.vue";
import BaseImageFileInput from "@/components/base/BaseImageFileInput.vue";
import BaseModal from "@/components/base/BaseModal.vue";
import { useFormat } from "@/composables/common/useFormat";
import { useAvatarDraft } from "@/composables/profile/useAvatarDraft";
import type { MessageKey } from "@/locales/en";
import type { UserSummary } from "@/types/user.types";
import {
  AVATAR_ZOOM_MAX,
  AVATAR_ZOOM_MIN,
  AVATAR_ZOOM_STEP,
  MAX_IMAGE_BYTES,
} from "@/utils/constants/limits.constants";
import { logError } from "@/utils/logger";
import { toOptionalMediaUrl } from "@/utils/media";

interface AvatarUploadProps {
  user: UserSummary;
  saving?: boolean;
  removing?: boolean;
}

interface AvatarUploadEmits {
  save: [file: File];
  remove: [];
}

const { user, saving, removing } = defineProps<AvatarUploadProps>();
const emit = defineEmits<AvatarUploadEmits>();

const visible = defineModel<boolean>("visible", { required: true });

const { t } = useI18n();
const { formatPercent } = useFormat();

const maxImageMegabytes = MAX_IMAGE_BYTES / 1024 / 1024;

const fileInput = useTemplateRef<InstanceType<typeof BaseImageFileInput>>("fileInput");
const isCropping = ref(false);
const processErrorKey = ref<MessageKey | null>(null);

const isBusy = computed(() => saving || removing || isCropping.value);

const {
  draftFile,
  previewUrl,
  zoom,
  errorKey,
  isDragging,
  onFileChange,
  onDrop,
  clear,
  toCroppedFile,
} = useAvatarDraft(() => isBusy.value);

const shownImageUrl = computed(() => previewUrl.value ?? toOptionalMediaUrl(user.image));
const shownErrorKey = computed(() => errorKey.value ?? processErrorKey.value);
const zoomLabel = computed(() => formatPercent(Math.round(zoom.value * 100)));
const previewStyle = computed(() =>
  previewUrl.value ? { transform: `scale(${String(zoom.value)})` } : undefined
);

watch(draftFile, () => {
  processErrorKey.value = null;
});

watch(visible, (open) => {
  if (!open) {
    clear();
    processErrorKey.value = null;
  }
});

function openPicker(): void {
  fileInput.value?.openPicker();
}

async function save(): Promise<void> {
  processErrorKey.value = null;
  isCropping.value = true;
  try {
    const file = await toCroppedFile();
    if (file) {
      emit("save", file);
    }
  } catch (error) {
    logError("Avatar crop")(error);
    processErrorKey.value = "profile.avatar.processFailed";
  } finally {
    isCropping.value = false;
  }
}
</script>

<template>
  <BaseModal
    v-model:visible="visible"
    :header="t('profile.avatar.title')"
    width-class="max-w-md"
    :persistent="isBusy"
  >
    <div class="flex flex-col gap-5">
      <p class="text-sm text-muted-foreground">{{ t("profile.avatar.description") }}</p>

      <div
        class="flex flex-col items-center gap-4 rounded-xl border border-border bg-card-subtle p-4"
      >
        <div
          v-if="shownImageUrl"
          class="size-36 overflow-hidden rounded-full border-2 border-card shadow-sm"
        >
          <img
            :src="shownImageUrl"
            :alt="t('profile.avatar.previewAlt')"
            :style="previewStyle"
            class="size-full object-cover select-none"
            draggable="false"
            data-test="avatar-preview"
          />
        </div>
        <BaseAvatar
          v-else
          size="xl"
          :name="user.name"
          :surname="user.surname"
          :email="user.email"
        />

        <div
          :class="[
            'flex w-full items-center gap-3 transition-opacity',
            { 'opacity-40': !draftFile },
          ]"
        >
          <i class="pi pi-search-minus text-muted-foreground" aria-hidden="true" />
          <Slider
            v-model="zoom"
            :min="AVATAR_ZOOM_MIN"
            :max="AVATAR_ZOOM_MAX"
            :step="AVATAR_ZOOM_STEP"
            :disabled="!draftFile || isBusy"
            :aria-label="t('profile.avatar.zoom')"
            class="flex-1"
            data-test="avatar-zoom"
          />
          <i class="pi pi-search-plus text-muted-foreground" aria-hidden="true" />
          <span
            class="w-12 text-right text-code text-xs text-muted-foreground tabular-nums"
            data-test="avatar-zoom-value"
          >
            {{ zoomLabel }}
          </span>
        </div>
      </div>

      <BaseImageFileInput ref="fileInput" data-test="avatar-input" @change="onFileChange" />

      <BaseImageDropZone
        v-model:dragging="isDragging"
        class="py-6"
        data-test="avatar-drop-zone"
        @drop="onDrop"
      >
        <BaseButton
          variant="secondary"
          icon="pi pi-upload"
          :label="t('profile.avatar.choose')"
          :disabled="isBusy"
          data-test="avatar-choose"
          @click="openPicker"
        />
        <p class="text-sm text-foreground">{{ t("profile.avatar.dropHint") }}</p>
        <p class="text-caption">
          {{ t("common.imageUpload.requirements", { size: maxImageMegabytes }) }}
        </p>
      </BaseImageDropZone>

      <p v-if="shownErrorKey" class="text-sm text-primary" role="alert" data-test="avatar-error">
        {{ t(shownErrorKey, { size: maxImageMegabytes }) }}
      </p>
    </div>

    <template #footer>
      <div class="flex w-full flex-wrap items-center justify-between gap-3">
        <BaseButton
          v-if="user.image"
          variant="danger-outline"
          icon="pi pi-trash"
          :label="t('common.remove')"
          :loading="removing"
          :disabled="saving || isCropping"
          data-test="avatar-remove"
          @click="emit('remove')"
        />
        <span v-else aria-hidden="true" />
        <div class="flex gap-3">
          <BaseButton
            variant="secondary"
            :label="t('common.cancel')"
            :disabled="isBusy"
            data-test="avatar-cancel"
            @click="visible = false"
          />
          <BaseButton
            :label="t('profile.avatar.save')"
            :loading="saving || isCropping"
            :disabled="!draftFile || removing"
            data-test="avatar-save"
            @click="save"
          />
        </div>
      </div>
    </template>
  </BaseModal>
</template>
