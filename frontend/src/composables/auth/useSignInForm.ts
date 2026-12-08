import { email, helpers, required } from "@vuelidate/validators";
import { type ComputedRef, reactive, type Ref } from "vue";
import { useI18n } from "vue-i18n";

import { useValidatedForm } from "@/composables/common/useValidatedForm";
import type { SignInErrors, SignInField, SignInPayload } from "@/types/auth.types";

const SIGN_IN_FIELDS: readonly SignInField[] = ["email", "password"];

interface SignInForm {
  form: SignInPayload;
  errors: ComputedRef<SignInErrors>;
  formError: Ref<string | null>;
  touch: (field: SignInField) => void;
  validate: () => Promise<boolean>;
  toPayload: () => SignInPayload;
  applyServerError: (error: unknown) => void;
}

export function useSignInForm(): SignInForm {
  const { t } = useI18n();
  const form = reactive<SignInPayload>({ email: "", password: "" });

  const rules = {
    email: {
      required: helpers.withMessage(() => t("validation.emailRequired"), required),
      email: helpers.withMessage(() => t("validation.emailInvalid"), email),
    },
    password: {
      required: helpers.withMessage(() => t("validation.passwordRequired"), required),
    },
  };

  const { server, errors, touch, validate, formError } = useValidatedForm(
    SIGN_IN_FIELDS,
    form,
    rules
  );

  function toPayload(): SignInPayload {
    return { email: form.email.trim(), password: form.password };
  }

  function applyServerError(error: unknown): void {
    server.apply(error, {
      401: t("errors.invalidCredentials"),
      403: t("errors.invalidCredentials"),
      429: t("errors.tooManyAttempts"),
    });
  }

  return {
    form,
    errors,
    formError,
    touch,
    validate,
    toPayload,
    applyServerError,
  };
}
