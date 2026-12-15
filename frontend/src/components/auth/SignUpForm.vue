<script setup lang="ts">
import { useTemplateRef } from "vue";
import { useI18n } from "vue-i18n";

import BaseButton from "@/components/base/BaseButton.vue";
import BaseFormAlert from "@/components/base/BaseFormAlert.vue";
import BaseFormField from "@/components/base/BaseFormField.vue";
import BaseInput from "@/components/base/BaseInput.vue";
import type { SignUpErrors, SignUpField, SignUpFormExpose } from "@/types/auth.types";

interface SignUpFormProps {
  errors?: SignUpErrors;
  formError?: string | null;
  loading?: boolean;
}

interface SignUpFormEmits {
  submit: [];
  blur: [field: SignUpField];
}

const { errors = {}, formError = null, loading } = defineProps<SignUpFormProps>();
const emit = defineEmits<SignUpFormEmits>();

const { t } = useI18n();

const name = defineModel<string>("name", { required: true });
const surname = defineModel<string>("surname", { required: true });
const email = defineModel<string>("email", { required: true });
const password = defineModel<string>("password", { required: true });
const confirmPassword = defineModel<string>("confirmPassword", { required: true });

const FIELD_IDS: Record<SignUpField, string> = {
  name: "sign-up-name",
  surname: "sign-up-surname",
  email: "sign-up-email",
  password: "sign-up-password",
  confirmPassword: "sign-up-confirm-password",
};

const formElement = useTemplateRef<HTMLFormElement>("form");

function focusField(field: SignUpField): void {
  formElement.value?.querySelector<HTMLInputElement>(`#${FIELD_IDS[field]}`)?.focus();
}

defineExpose<SignUpFormExpose>({ focusField });
</script>

<template>
  <form ref="form" class="flex flex-col gap-5" novalidate @submit.prevent="emit('submit')">
    <BaseFormAlert v-if="formError" :message="formError" />

    <div class="grid gap-5 sm:grid-cols-2">
      <BaseFormField
        v-slot="{ id, invalid, describedBy }"
        :input-id="FIELD_IDS.name"
        :label="t('auth.fields.firstName')"
        :error="errors.name"
      >
        <BaseInput
          :id="id"
          v-model="name"
          icon="pi pi-user"
          :placeholder="t('auth.fields.firstNamePlaceholder')"
          autocomplete="given-name"
          :invalid="invalid"
          :aria-describedby="describedBy"
          @blur="emit('blur', 'name')"
        />
      </BaseFormField>

      <BaseFormField
        v-slot="{ id, invalid, describedBy }"
        :input-id="FIELD_IDS.surname"
        :label="t('auth.fields.lastName')"
        :error="errors.surname"
      >
        <BaseInput
          :id="id"
          v-model="surname"
          :placeholder="t('auth.fields.lastNamePlaceholder')"
          autocomplete="family-name"
          :invalid="invalid"
          :aria-describedby="describedBy"
          @blur="emit('blur', 'surname')"
        />
      </BaseFormField>
    </div>

    <BaseFormField
      v-slot="{ id, invalid, describedBy }"
      :input-id="FIELD_IDS.email"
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
      :input-id="FIELD_IDS.password"
      :label="t('auth.fields.password')"
      :error="errors.password"
    >
      <BaseInput
        :id="id"
        v-model="password"
        is-password
        :placeholder="t('auth.signUp.passwordPlaceholder')"
        autocomplete="new-password"
        :invalid="invalid"
        :aria-describedby="describedBy"
        @blur="emit('blur', 'password')"
      />
    </BaseFormField>

    <BaseFormField
      v-slot="{ id, invalid, describedBy }"
      :input-id="FIELD_IDS.confirmPassword"
      :label="t('auth.fields.confirmPassword')"
      :error="errors.confirmPassword"
    >
      <BaseInput
        :id="id"
        v-model="confirmPassword"
        is-password
        :placeholder="t('auth.signUp.confirmPasswordPlaceholder')"
        autocomplete="new-password"
        :invalid="invalid"
        :aria-describedby="describedBy"
        @blur="emit('blur', 'confirmPassword')"
      />
    </BaseFormField>

    <BaseButton type="submit" :label="t('auth.signUp.submit')" size="lg" block :loading="loading" />
  </form>
</template>
