<script setup lang="ts">
import { computed } from "vue";
import { useI18n } from "vue-i18n";

import BaseAvatar from "@/components/base/BaseAvatar.vue";
import BaseCard from "@/components/base/BaseCard.vue";
import type { UserSummary } from "@/types/user.types";
import { toMediaUrl } from "@/utils/media";
import { getFullName } from "@/utils/user";

interface ProfileHeaderCardProps {
  user: UserSummary;
}

const { user } = defineProps<ProfileHeaderCardProps>();

const { t } = useI18n();

const fullName = computed(() => getFullName(user) || t("profile.fallbackName"));
</script>

<template>
  <BaseCard>
    <div class="flex items-center gap-4">
      <BaseAvatar
        size="lg"
        :name="user.name"
        :surname="user.surname"
        :email="user.email"
        :src="user.image ? toMediaUrl(user.image) : null"
      />
      <div class="flex min-w-0 flex-col gap-0.5">
        <h2 class="truncate text-card-title">{{ fullName }}</h2>
        <p class="truncate text-sm text-muted-foreground">{{ user.email }}</p>
      </div>
    </div>
  </BaseCard>
</template>
