<script setup lang="ts">
import { computed, ref, watch } from "vue";
import { useI18n } from "vue-i18n";

import type { AvatarSize } from "@/types/ui.types";
import { getInitials } from "@/utils/initials";
import { getFullName } from "@/utils/user";

interface BaseAvatarProps {
  name?: string | null;
  surname?: string | null;
  email?: string | null;
  src?: string | null;
  size?: AvatarSize;
}

const {
  name = null,
  surname = null,
  email = null,
  src = null,
  size = "md",
} = defineProps<BaseAvatarProps>();

const { t } = useI18n();

const SIZE_CLASSES: Record<AvatarSize, string> = {
  sm: "size-8 text-xs",
  md: "size-10 text-sm",
  lg: "size-16 text-xl",
  xl: "size-36 text-4xl",
};

const imageFailed = ref(false);
watch(
  () => src,
  () => {
    imageFailed.value = false;
  }
);

const initials = computed(() => getInitials({ name, surname, email }));
const altText = computed(() => getFullName({ name, surname }) || (email ?? t("common.user")));
</script>

<template>
  <span
    :class="[
      'inline-flex shrink-0 items-center justify-center overflow-hidden rounded-full bg-primary/10 font-semibold text-primary-hover',
      SIZE_CLASSES[size],
    ]"
  >
    <img
      v-if="src && !imageFailed"
      :src="src"
      :alt="altText"
      class="size-full object-cover"
      @error="imageFailed = true"
    />
    <span v-else :aria-label="altText" role="img">{{ initials }}</span>
  </span>
</template>
