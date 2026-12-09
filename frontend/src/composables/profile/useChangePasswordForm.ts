import { helpers, required, sameAs } from "@vuelidate/validators";
import { type ComputedRef, reactive, type Ref, toRef } from "vue";
import { useI18n } from "vue-i18n";

import { useValidatedForm } from "@/composables/common/useValidatedForm";
import type {
  ChangePasswordErrors,
  ChangePasswordField,
  ChangePasswordFormValues,
  ChangePasswordPayload,
} from "@/types/user.types";
import { API_ERROR_CODES } from "@/utils/constants/error-code.constants";
import { getErrorCode } from "@/utils/errors";
import { passwordRuleValidators } from "@/utils/password-rules";

const CHANGE_PASSWORD_FIELDS: readonly ChangePasswordField[] = [
  "currentPassword",
  "newPassword",
  "confirmPassword",
];

interface ChangePasswordForm {
  form: ChangePasswordFormValues;
  errors: ComputedRef<ChangePasswordErrors>;
  formError: Ref<string | null>;
  touch: (field: ChangePasswordField) => void;
  validate: () => Promise<boolean>;
  toPayload: () => ChangePasswordPayload;
  applyServerError: (error: unknown) => void;
  reset: () => void;
}

export function useChangePasswordForm(): ChangePasswordForm {
  const { t } = useI18n();
  const form = reactive<ChangePasswordFormValues>({
    currentPassword: "",
    newPassword: "",
    confirmPassword: "",
  });

  const rules = {
    currentPassword: {
      required: helpers.withMessage(() => t("validation.currentPasswordRequired"), required),
    },
    newPassword: {
      required: helpers.withMessage(() => t("validation.newPasswordRequired"), required),
      ...passwordRuleValidators(t),
      differsFromCurrent: helpers.withMessage(
        () => t("validation.newPasswordUnchanged"),
        (value: string) => value === "" || value !== form.currentPassword
      ),
    },
    confirmPassword: {
      required: helpers.withMessage(() => t("validation.confirmNewPasswordRequired"), required),
      sameAsNewPassword: helpers.withMessage(
        () => t("validation.passwordsMismatch"),
        sameAs(toRef(form, "newPassword"))
      ),
    },
  };

  const { v$, server, errors, touch, validate, formError } = useValidatedForm(
    CHANGE_PASSWORD_FIELDS,
    form,
    rules
  );

  function toPayload(): ChangePasswordPayload {
    return { currentPassword: form.currentPassword, newPassword: form.newPassword };
  }

  function applyServerError(error: unknown): void {
    if (getErrorCode(error) === API_ERROR_CODES.USER_INCORRECT_PASSWORD) {
      server.setFieldError("currentPassword", t("errors.api.userIncorrectPassword"));
      return;
    }
    server.apply(error);
  }

  function reset(): void {
    form.currentPassword = "";
    form.newPassword = "";
    form.confirmPassword = "";
    v$.value.$reset();
    server.clear();
  }

  return {
    form,
    errors,
    formError,
    touch,
    validate,
    toPayload,
    applyServerError,
    reset,
  };
}
