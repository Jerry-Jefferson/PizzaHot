<script setup lang="ts">
import { useI18n } from "vue-i18n";
import { RouterLink, useRoute, useRouter } from "vue-router";

import SignInForm from "@/components/auth/SignInForm.vue";
import { useSignInForm } from "@/composables/auth/useSignInForm";
import { useAction } from "@/composables/common/useAction";
import { useAuthStore } from "@/stores/auth";
import { getPostSignInRoute } from "@/utils/auth-redirect";
import { ROUTES } from "@/utils/constants/routes.constants";

const { t } = useI18n();

const auth = useAuthStore();
const route = useRoute();
const router = useRouter();
const { form, errors, formError, touch, validate, toPayload, applyServerError } = useSignInForm();

async function signInAndRedirect(): Promise<void> {
  const user = await auth.signIn(toPayload());
  await router.replace(getPostSignInRoute(user, route.query.redirect));
}

const { run: signIn, isRunning: isSubmitting } = useAction(signInAndRedirect);

async function submit(): Promise<void> {
  if (isSubmitting() || !(await validate())) {
    return;
  }
  try {
    await signIn();
  } catch (error) {
    applyServerError(error);
  }
}
</script>

<template>
  <section class="flex flex-col gap-8">
    <header class="flex flex-col gap-2">
      <h1 class="text-page-title">{{ t("auth.signIn.title") }}</h1>
      <p class="text-muted-foreground">{{ t("auth.signIn.subtitle") }}</p>
    </header>

    <SignInForm
      v-model:email="form.email"
      v-model:password="form.password"
      :errors="errors"
      :form-error="formError"
      :loading="isSubmitting()"
      @blur="touch"
      @submit="submit"
    />

    <i18n-t
      scope="global"
      keypath="auth.signIn.noAccount"
      tag="p"
      class="text-center text-sm text-muted-foreground"
    >
      <template #link>
        <RouterLink
          :to="{ name: ROUTES.SIGN_UP.NAME }"
          class="font-medium text-primary hover:underline"
        >
          {{ t("auth.signIn.createAccountLink") }}
        </RouterLink>
      </template>
    </i18n-t>
  </section>
</template>
