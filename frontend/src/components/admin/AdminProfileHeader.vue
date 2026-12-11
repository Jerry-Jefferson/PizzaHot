<script setup lang="ts">
import { computed } from "vue";
import { useI18n } from "vue-i18n";

import BaseButton from "@/components/base/BaseButton.vue";
import BaseStatusBadge from "@/components/base/BaseStatusBadge.vue";
import BaseSubtlePanel from "@/components/base/BaseSubtlePanel.vue";
import AvatarEditable from "@/components/profile/AvatarEditable.vue";
import type { UserSummary } from "@/types/user.types";
import { getUserDisplayName } from "@/utils/user";

interface AdminProfileHeaderProps {
  user: UserSummary;
}

interface AdminProfileHeaderEmits {
  editAvatar: [];
}

const { user } = defineProps<AdminProfileHeaderProps>();
const emit = defineEmits<AdminProfileHeaderEmits>();

const { t } = useI18n();

const displayName = computed(() => getUserDisplayName(user));
</script>

<template>
  <BaseSubtlePanel>
    <div class="flex flex-wrap items-center gap-4">
      <AvatarEditable :user="user" @edit="emit('editAvatar')" />
      <div class="flex min-w-0 flex-1 flex-col gap-0.5">
        <h3 class="truncate text-card-title" data-test="admin-name">{{ displayName }}</h3>
        <p class="truncate text-sm text-muted-foreground" data-test="admin-email">
          {{ user.email }}
        </p>
      </div>
      <BaseStatusBadge tone="primary" data-test="admin-badge">
        {{ t("user.administrator") }}
      </BaseStatusBadge>
      <BaseButton
        variant="secondary"
        size="sm"
        icon="pi pi-camera"
        :label="t('profile.avatar.change')"
        data-test="change-photo"
        @click="emit('editAvatar')"
      />
    </div>
  </BaseSubtlePanel>
</template>
