<script setup lang="ts">
import { RouterLink, useRoute, useRouter } from "vue-router";

import SignInForm from "@/components/auth/SignInForm.vue";
import { useSignInForm } from "@/composables/auth/useSignInForm";
import { useAction } from "@/composables/common/useAction";
import { useAuthStore } from "@/stores/auth";
import { getPostSignInRoute } from "@/utils/auth-redirect";
import { ROUTES } from "@/utils/constants/routes.constants";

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
  if (isSubmitting.value || !(await validate())) {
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
      <h1 class="text-page-title">Welcome back</h1>
      <p class="text-muted-foreground">Sign in to your account to continue.</p>
    </header>

    <SignInForm
      v-model:email="form.email"
      v-model:password="form.password"
      :errors="errors"
      :form-error="formError"
      :loading="isSubmitting"
      @blur="touch"
      @submit="submit"
    />

    <p class="text-center text-sm text-muted-foreground">
      Don't have an account?
      <RouterLink
        :to="{ name: ROUTES.SIGN_UP.NAME }"
        class="font-medium text-primary hover:underline"
      >
        Create one
      </RouterLink>
    </p>
  </section>
</template>
