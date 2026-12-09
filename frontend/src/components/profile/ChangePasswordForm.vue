<script setup lang="ts">
import { useI18n } from "vue-i18n";

import BaseButton from "@/components/base/BaseButton.vue";
import BaseCard from "@/components/base/BaseCard.vue";
import BaseFormAlert from "@/components/base/BaseFormAlert.vue";
import BaseFormField from "@/components/base/BaseFormField.vue";
import BaseInput from "@/components/base/BaseInput.vue";
import type { ChangePasswordErrors, ChangePasswordField } from "@/types/user.types";

interface ChangePasswordFormProps {
  errors?: ChangePasswordErrors;
  formError?: string | null;
  loading?: boolean;
}

interface ChangePasswordFormEmits {
  submit: [];
  blur: [field: ChangePasswordField];
}

const { errors = {}, formError = null, loading } = defineProps<ChangePasswordFormProps>();
const emit = defineEmits<ChangePasswordFormEmits>();

const { t } = useI18n();

const currentPassword = defineModel<string>("currentPassword", { required: true });
const newPassword = defineModel<string>("newPassword", { required: true });
const confirmPassword = defineModel<string>("confirmPassword", { required: true });
</script>

<template>
  <BaseCard>
    <template #header>
      <h2 class="flex items-center gap-2 text-section-title">
        <i class="pi pi-lock text-muted-foreground" aria-hidden="true" />
        {{ t("profile.password.title") }}
      </h2>
    </template>

    <form class="flex flex-col gap-5" novalidate @submit.prevent="emit('submit')">
      <BaseFormAlert v-if="formError" :message="formError" />

      <BaseFormField
        v-slot="{ id, invalid, describedBy }"
        input-id="current-password"
        :label="t('profile.password.current')"
        :error="errors.currentPassword"
      >
        <BaseInput
          :id="id"
          v-model="currentPassword"
          is-password
          autocomplete="current-password"
          :invalid="invalid"
          :aria-describedby="describedBy"
          @blur="emit('blur', 'currentPassword')"
        />
      </BaseFormField>

      <BaseFormField
        v-slot="{ id, invalid, describedBy }"
        input-id="new-password"
        :label="t('profile.password.new')"
        :error="errors.newPassword"
      >
        <BaseInput
          :id="id"
          v-model="newPassword"
          is-password
          autocomplete="new-password"
          :invalid="invalid"
          :aria-describedby="describedBy"
          @blur="emit('blur', 'newPassword')"
        />
      </BaseFormField>

      <BaseFormField
        v-slot="{ id, invalid, describedBy }"
        input-id="confirm-new-password"
        :label="t('profile.password.confirm')"
        :error="errors.confirmPassword"
      >
        <BaseInput
          :id="id"
          v-model="confirmPassword"
          is-password
          autocomplete="new-password"
          :invalid="invalid"
          :aria-describedby="describedBy"
          @blur="emit('blur', 'confirmPassword')"
        />
      </BaseFormField>

      <div class="flex justify-end">
        <BaseButton
          type="submit"
          variant="secondary"
          :label="t('profile.password.submit')"
          :loading="loading"
        />
      </div>
    </form>
  </BaseCard>
</template>
