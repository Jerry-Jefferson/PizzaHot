import { helpers } from "@vuelidate/validators";
import { type ComputedRef, type MaybeRefOrGetter, reactive, type Ref, ref, toValue } from "vue";
import { useI18n } from "vue-i18n";

import { useValidatedForm } from "@/composables/common/useValidatedForm";
import {
  DiscountMode,
  type Promocode,
  type PromocodeField,
  type PromocodeFormErrors,
  type PromocodeFormMode,
  type PromocodeFormValues,
  type PromocodePayload,
} from "@/types/promocode.types";
import { API_ERROR_CODES } from "@/utils/constants/error-code.constants";
import {
  MAX_PERCENTAGE_DISCOUNT,
  PROMOCODE_CODE_MAX_LENGTH,
} from "@/utils/constants/promocode.constants";
import { getErrorCode } from "@/utils/errors";
import { startOfTomorrow, toExpiryDay, toExpiryTimestamp } from "@/utils/promocode";

const PROMOCODE_FIELDS: readonly PromocodeField[] = [
  "code",
  "discount",
  "discountMode",
  "validTill",
];

interface PromocodeForm {
  form: PromocodeFormValues;
  isActive: Ref<boolean>;
  errors: ComputedRef<PromocodeFormErrors>;
  formError: Ref<string | null>;
  touch: (field: PromocodeField) => void;
  validate: () => Promise<boolean>;
  fill: (promocode?: Promocode) => void;
  toPayload: () => PromocodePayload;
  applyServerError: (error: unknown) => void;
}

const isFilled = (value: string): boolean => value.trim().length > 0;
const fitsCodeLength = (value: string): boolean => value.trim().length <= PROMOCODE_CODE_MAX_LENGTH;
const isPositiveWholeNumber = (value: number | null): boolean =>
  value !== null && Number.isInteger(value) && value > 0;
const isPicked = (value: Date | null): boolean => value !== null;

export function usePromocodeForm(mode: MaybeRefOrGetter<PromocodeFormMode>): PromocodeForm {
  const { t } = useI18n();
  const form = reactive<PromocodeFormValues>({
    code: "",
    discount: null,
    discountMode: DiscountMode.PERCENTAGE,
    validTill: null,
  });
  const isActive = ref(true);
  const wasActive = ref(true);

  const fitsPercentage = (value: number | null): boolean =>
    form.discountMode !== DiscountMode.PERCENTAGE ||
    value === null ||
    value <= MAX_PERCENTAGE_DISCOUNT;

  const isFutureOnCreate = (value: Date | null): boolean =>
    toValue(mode) === "edit" || value === null || value >= startOfTomorrow();

  const rules = {
    code: {
      required: helpers.withMessage(() => t("validation.codeRequired"), isFilled),
      maxLength: helpers.withMessage(
        () => t("validation.codeMaxLength", { max: PROMOCODE_CODE_MAX_LENGTH }),
        fitsCodeLength
      ),
    },
    discount: {
      positive: helpers.withMessage(() => t("validation.discountPositive"), isPositiveWholeNumber),
      percentage: helpers.withMessage(
        () => t("validation.percentageMax", { max: MAX_PERCENTAGE_DISCOUNT }),
        fitsPercentage
      ),
    },
    discountMode: {},
    validTill: {
      required: helpers.withMessage(() => t("validation.expiryRequired"), isPicked),
      future: helpers.withMessage(() => t("validation.expiryFuture"), isFutureOnCreate),
    },
  };

  const { v$, server, errors, touch, validate, formError } = useValidatedForm(
    PROMOCODE_FIELDS,
    form,
    rules
  );

  function fill(promocode?: Promocode): void {
    form.code = promocode?.code ?? "";
    form.discount = promocode?.discount ?? null;
    form.discountMode = promocode?.discountMode ?? DiscountMode.PERCENTAGE;
    form.validTill = promocode ? toExpiryDay(promocode.validTill) : null;
    isActive.value = !promocode?.deletedAt;
    wasActive.value = isActive.value;
    server.clear();
    v$.value.$reset();
  }

  function toPayload(): PromocodePayload {
    return {
      code: form.code.trim().toUpperCase(),
      discount: form.discount ?? 0,
      discountMode: form.discountMode,
      validTill: form.validTill ? toExpiryTimestamp(form.validTill) : "",
    };
  }

  function applyServerError(error: unknown): void {
    const code = getErrorCode(error);
    if (code === API_ERROR_CODES.PROMOCODE_CODE_TAKEN) {
      server.setFieldError("code", t("errors.api.promocodeCodeTaken"));
      return;
    }
    if (code === API_ERROR_CODES.PROMOCODE_NOT_FOUND && !wasActive.value && !isActive.value) {
      formError.value = t("errors.inactivePromocodeEdit");
      return;
    }
    server.apply(error);
  }

  return {
    form,
    isActive,
    errors,
    formError,
    touch,
    validate,
    fill,
    toPayload,
    applyServerError,
  };
}
