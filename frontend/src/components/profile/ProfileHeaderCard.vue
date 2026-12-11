<script setup lang="ts">
import { computed } from "vue";
import { useI18n } from "vue-i18n";

import BaseButton from "@/components/base/BaseButton.vue";
import BaseCard from "@/components/base/BaseCard.vue";
import AvatarEditable from "@/components/profile/AvatarEditable.vue";
import type { UserSummary } from "@/types/user.types";
import { getFullName } from "@/utils/user";

interface ProfileHeaderCardProps {
  user: UserSummary;
}

interface ProfileHeaderCardEmits {
  editAvatar: [];
}

const { user } = defineProps<ProfileHeaderCardProps>();
const emit = defineEmits<ProfileHeaderCardEmits>();

const { t } = useI18n();

const fullName = computed(() => getFullName(user) || t("profile.fallbackName"));
</script>

<template>
  <BaseCard>
    <div class="flex flex-wrap items-center gap-4">
      <AvatarEditable :user="user" @edit="emit('editAvatar')" />
      <div class="flex min-w-0 flex-1 flex-col gap-0.5">
        <h2 class="truncate text-card-title">{{ fullName }}</h2>
        <p class="truncate text-sm text-muted-foreground">{{ user.email }}</p>
      </div>
      <BaseButton
        variant="secondary"
        size="sm"
        icon="pi pi-camera"
        :label="t('profile.avatar.change')"
        data-test="change-photo"
        @click="emit('editAvatar')"
      />
    </div>
  </BaseCard>
</template>
