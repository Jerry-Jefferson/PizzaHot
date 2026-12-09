<script setup lang="ts">
import { nextTick, useTemplateRef } from "vue";
import { useI18n } from "vue-i18n";
import { RouterLink, useRouter } from "vue-router";

import SignUpForm from "@/components/auth/SignUpForm.vue";
import { useSignUpForm } from "@/composables/auth/useSignUpForm";
import { useAction } from "@/composables/common/useAction";
import { useAppToast } from "@/composables/common/useAppToast";
import { useAuthStore } from "@/stores/auth";
import { useLocaleStore } from "@/stores/locale";
import type { SignUpFormExpose } from "@/types/auth.types";
import { ROUTES } from "@/utils/constants/routes.constants";

const { t } = useI18n();

const auth = useAuthStore();
const localeStore = useLocaleStore();
const router = useRouter();
const { showSuccess } = useAppToast();
const { form, errors, formError, firstInvalidField, touch, validate, toPayload, applyServerError } =
  useSignUpForm();

const signUpForm = useTemplateRef<SignUpFormExpose>("signUpForm");

async function signUpAndGoHome(): Promise<void> {
  await auth.signUp({ ...toPayload(), locale: localeStore.locale });
  showSuccess(t("auth.signUp.created"), t("auth.signUp.createdDetail"));
  await router.push({ name: ROUTES.HOME.NAME });
}

const { run: signUp, isRunning: isSubmitting } = useAction(signUpAndGoHome);

async function focusFirstInvalidField(): Promise<void> {
  await nextTick();
  if (firstInvalidField.value) {
    signUpForm.value?.focusField(firstInvalidField.value);
  }
}

async function submit(): Promise<void> {
  if (isSubmitting()) {
    return;
  }
  if (!(await validate())) {
    await focusFirstInvalidField();
    return;
  }
  try {
    await signUp();
  } catch (error) {
    applyServerError(error);
    await focusFirstInvalidField();
  }
}
</script>

<template>
  <section class="flex flex-col gap-8">
    <header class="flex flex-col gap-2">
      <h1 class="text-page-title">{{ t("auth.signUp.title") }}</h1>
      <p class="text-muted-foreground">{{ t("auth.signUp.subtitle") }}</p>
    </header>

    <SignUpForm
      ref="signUpForm"
      v-model:name="form.name"
      v-model:surname="form.surname"
      v-model:email="form.email"
      v-model:password="form.password"
      v-model:confirm-password="form.confirmPassword"
      :errors="errors"
      :form-error="formError"
      :loading="isSubmitting()"
      @blur="touch"
      @submit="submit"
    />

    <i18n-t
      scope="global"
      keypath="auth.signUp.hasAccount"
      tag="p"
      class="text-center text-sm text-muted-foreground"
    >
      <template #link>
        <RouterLink
          :to="{ name: ROUTES.SIGN_IN.NAME }"
          class="font-medium text-primary hover:underline"
        >
          {{ t("auth.signUp.signInLink") }}
        </RouterLink>
      </template>
    </i18n-t>
  </section>
</template>
