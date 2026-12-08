<script setup lang="ts">
import { useI18n } from "vue-i18n";

import BaseButton from "@/components/base/BaseButton.vue";
import BaseFormAlert from "@/components/base/BaseFormAlert.vue";
import BaseFormField from "@/components/base/BaseFormField.vue";
import BaseInput from "@/components/base/BaseInput.vue";
import type { SignInErrors, SignInField } from "@/types/auth.types";

interface SignInFormProps {
  errors?: SignInErrors;
  formError?: string | null;
  loading?: boolean;
}

interface SignInFormEmits {
  submit: [];
  blur: [field: SignInField];
}

const { errors = {}, formError = null, loading } = defineProps<SignInFormProps>();
const emit = defineEmits<SignInFormEmits>();

const { t } = useI18n();

const email = defineModel<string>("email", { required: true });
const password = defineModel<string>("password", { required: true });
</script>

<template>
  <form class="flex flex-col gap-5" novalidate @submit.prevent="emit('submit')">
    <BaseFormAlert v-if="formError" :message="formError" />

    <BaseFormField
      v-slot="{ id, invalid, describedBy }"
      input-id="sign-in-email"
      :label="t('auth.fields.email')"
      :error="errors.email"
    >
      <BaseInput
        :id="id"
        v-model="email"
        type="email"
        icon="pi pi-envelope"
        :placeholder="t('auth.fields.emailPlaceholder')"
        autocomplete="email"
        :invalid="invalid"
        :aria-describedby="describedBy"
        @blur="emit('blur', 'email')"
      />
    </BaseFormField>

    <BaseFormField
      v-slot="{ id, invalid, describedBy }"
      input-id="sign-in-password"
      :label="t('auth.fields.password')"
      :error="errors.password"
    >
      <BaseInput
        :id="id"
        v-model="password"
        is-password
        :placeholder="t('auth.signIn.passwordPlaceholder')"
        autocomplete="current-password"
        :invalid="invalid"
        :aria-describedby="describedBy"
        @blur="emit('blur', 'password')"
      />
    </BaseFormField>

    <BaseButton type="submit" :label="t('auth.signIn.submit')" size="lg" block :loading="loading" />
  </form>
</template>
