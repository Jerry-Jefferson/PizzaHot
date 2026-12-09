import { email, helpers, required, sameAs } from "@vuelidate/validators";
import { type ComputedRef, reactive, type Ref, toRef } from "vue";
import { useI18n } from "vue-i18n";

import { useValidatedForm } from "@/composables/common/useValidatedForm";
import type {
  SignUpErrors,
  SignUpField,
  SignUpFormValues,
  SignUpPayload,
} from "@/types/auth.types";
import { API_ERROR_CODES } from "@/utils/constants/error-code.constants";
import { NAME_MAX } from "@/utils/constants/limits.constants";
import { getErrorCode } from "@/utils/errors";
import { passwordRuleValidators } from "@/utils/password-rules";

const SIGN_UP_FIELDS: readonly SignUpField[] = [
  "name",
  "surname",
  "email",
  "password",
  "confirmPassword",
];

interface SignUpForm {
  form: SignUpFormValues;
  errors: ComputedRef<SignUpErrors>;
  formError: Ref<string | null>;
  firstInvalidField: ComputedRef<SignUpField | undefined>;
  touch: (field: SignUpField) => void;
  validate: () => Promise<boolean>;
  toPayload: () => SignUpPayload;
  applyServerError: (error: unknown) => void;
}

const fitsNameLength = (value: string): boolean => value.trim().length <= NAME_MAX;

export function useSignUpForm(): SignUpForm {
  const { t } = useI18n();
  const form = reactive<SignUpFormValues>({
    name: "",
    surname: "",
    email: "",
    password: "",
    confirmPassword: "",
  });

  const rules = {
    name: {
      required: helpers.withMessage(() => t("validation.firstNameRequired"), required),
      maxLength: helpers.withMessage(
        () => t("validation.firstNameMaxLength", { max: NAME_MAX }),
        fitsNameLength
      ),
    },
    surname: {
      required: helpers.withMessage(() => t("validation.lastNameRequired"), required),
      maxLength: helpers.withMessage(
        () => t("validation.lastNameMaxLength", { max: NAME_MAX }),
        fitsNameLength
      ),
    },
    email: {
      required: helpers.withMessage(() => t("validation.emailRequired"), required),
      email: helpers.withMessage(() => t("validation.emailInvalid"), email),
    },
    password: {
      required: helpers.withMessage(() => t("validation.passwordRequired"), required),
      ...passwordRuleValidators(t),
    },
    confirmPassword: {
      required: helpers.withMessage(() => t("validation.confirmPasswordRequired"), required),
      sameAsPassword: helpers.withMessage(
        () => t("validation.passwordsMismatch"),
        sameAs(toRef(form, "password"))
      ),
    },
  };

  const { server, errors, touch, validate, firstInvalidField, formError } = useValidatedForm(
    SIGN_UP_FIELDS,
    form,
    rules
  );

  function toPayload(): SignUpPayload {
    return {
      name: form.name.trim(),
      surname: form.surname.trim(),
      email: form.email.trim(),
      password: form.password,
      confirmPassword: form.confirmPassword,
    };
  }

  function applyServerError(error: unknown): void {
    if (getErrorCode(error) === API_ERROR_CODES.USER_EMAIL_TAKEN) {
      server.setFieldError("email", t("errors.api.userEmailTaken"));
      return;
    }
    server.apply(error);
  }

  return {
    form,
    errors,
    formError,
    firstInvalidField,
    touch,
    validate,
    toPayload,
    applyServerError,
  };
}
