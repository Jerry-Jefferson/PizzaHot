<script setup lang="ts">
import { useI18n } from "vue-i18n";

import BaseAvatar from "@/components/base/BaseAvatar.vue";
import type { UserSummary } from "@/types/user.types";
import { toOptionalMediaUrl } from "@/utils/media";

interface AvatarEditableProps {
  user: UserSummary;
  disabled?: boolean;
}

interface AvatarEditableEmits {
  edit: [];
}

const { user, disabled } = defineProps<AvatarEditableProps>();
const emit = defineEmits<AvatarEditableEmits>();

const { t } = useI18n();
</script>

<template>
  <button
    type="button"
    :aria-label="t('profile.avatar.editLabel')"
    :disabled="disabled"
    class="group relative inline-flex shrink-0 cursor-pointer rounded-full focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-2 focus-visible:ring-offset-background focus-visible:outline-none disabled:cursor-not-allowed"
    data-test="avatar-edit"
    @click="emit('edit')"
  >
    <BaseAvatar
      size="lg"
      :name="user.name"
      :surname="user.surname"
      :email="user.email"
      :src="toOptionalMediaUrl(user.image)"
    />
    <span
      aria-hidden="true"
      class="absolute inset-0 flex items-center justify-center rounded-full bg-foreground/40 opacity-0 transition-opacity group-hover:opacity-100 group-focus-visible:opacity-100"
    >
      <i class="pi pi-camera text-lg text-primary-foreground" />
    </span>
    <span
      aria-hidden="true"
      class="absolute -right-0.5 -bottom-0.5 flex size-6 items-center justify-center rounded-full border border-border bg-card text-foreground transition-colors group-hover:border-primary group-hover:text-primary"
    >
      <i class="pi pi-camera text-xs" />
    </span>
  </button>
</template>
