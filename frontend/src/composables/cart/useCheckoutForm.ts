import { helpers, required } from "@vuelidate/validators";
import { computed, type ComputedRef, reactive, type Ref } from "vue";
import { useI18n } from "vue-i18n";

import { useValidatedForm } from "@/composables/common/useValidatedForm";
import {
  type CheckoutErrors,
  type CheckoutField,
  type CheckoutFormValues,
  type CreateOrderPayload,
  DeliveryType,
  PaymentMethod,
} from "@/types/order.types";
import { ADDRESS_MAX, ORDER_COMMENT_MAX } from "@/utils/constants/limits.constants";

const CHECKOUT_FIELDS: readonly CheckoutField[] = [
  "delivery",
  "paymentMethod",
  "address",
  "comment",
];

interface CheckoutForm {
  form: CheckoutFormValues;
  errors: ComputedRef<CheckoutErrors>;
  formError: Ref<string | null>;
  firstInvalidField: ComputedRef<CheckoutField | undefined>;
  touch: (field: CheckoutField) => void;
  validate: () => Promise<boolean>;
  toPayload: () => CreateOrderPayload;
  applyServerError: (error: unknown) => void;
}

const fitsLength =
  (max: number) =>
  (value: string): boolean =>
    value.trim().length <= max;

export function useCheckoutForm(): CheckoutForm {
  const { t } = useI18n();
  const form = reactive<CheckoutFormValues>({
    delivery: DeliveryType.DELIVERY,
    paymentMethod: PaymentMethod.CARD_ONLINE,
    address: "",
    comment: "",
  });

  const isDelivery = computed(() => form.delivery === DeliveryType.DELIVERY);

  const rules = {
    delivery: { required: helpers.withMessage(() => t("validation.deliveryRequired"), required) },
    paymentMethod: {
      required: helpers.withMessage(() => t("validation.paymentMethodRequired"), required),
    },
    address: {
      requiredForDelivery: helpers.withMessage(
        () => t("validation.addressRequired"),
        (value: string) => !isDelivery.value || value.trim().length > 0
      ),
      maxLength: helpers.withMessage(
        () => t("validation.addressMaxLength", { max: ADDRESS_MAX }),
        (value: string) => !isDelivery.value || fitsLength(ADDRESS_MAX)(value)
      ),
    },
    comment: {
      maxLength: helpers.withMessage(
        () => t("validation.commentMaxLength", { max: ORDER_COMMENT_MAX }),
        fitsLength(ORDER_COMMENT_MAX)
      ),
    },
  };

  const { server, errors, touch, validate, firstInvalidField, formError } = useValidatedForm(
    CHECKOUT_FIELDS,
    form,
    rules
  );

  function toPayload(): CreateOrderPayload {
    if (form.paymentMethod === "") {
      throw new Error("Payment method is required");
    }
    const comment = form.comment.trim();
    return {
      delivery: form.delivery,
      paymentMethod: form.paymentMethod,
      ...(isDelivery.value ? { address: form.address.trim() } : {}),
      comment: comment === "" ? null : comment,
    };
  }

  function applyServerError(error: unknown): void {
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
