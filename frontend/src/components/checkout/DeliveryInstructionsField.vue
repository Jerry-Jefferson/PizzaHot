<script setup lang="ts">
import { computed } from "vue";
import { useI18n } from "vue-i18n";

import BaseFormField from "@/components/base/BaseFormField.vue";
import BaseTextarea from "@/components/base/BaseTextarea.vue";
import { DeliveryType } from "@/types/order.types";
import { ORDER_COMMENT_MAX } from "@/utils/constants/limits.constants";

interface DeliveryInstructionsFieldProps {
  delivery: DeliveryType;
  error?: string;
}

interface DeliveryInstructionsFieldEmits {
  blur: [];
}

const { delivery, error } = defineProps<DeliveryInstructionsFieldProps>();
const emit = defineEmits<DeliveryInstructionsFieldEmits>();

const { t } = useI18n();

const model = defineModel<string>({ required: true });

const isDelivery = computed(() => delivery === DeliveryType.DELIVERY);
const label = computed(() =>
  isDelivery.value
    ? t("checkout.instructions.deliveryLabel")
    : t("checkout.instructions.pickupLabel")
);
const placeholder = computed(() =>
  isDelivery.value
    ? t("checkout.instructions.deliveryPlaceholder")
    : t("checkout.instructions.pickupPlaceholder")
);
</script>

<template>
  <BaseFormField input-id="checkout-comment" :label="label" :error="error">
    <template #default="{ id, invalid, describedBy }">
      <BaseTextarea
        :id="id"
        v-model="model"
        :placeholder="placeholder"
        :maxlength="ORDER_COMMENT_MAX"
        :invalid="invalid"
        :aria-describedby="describedBy"
        @blur="emit('blur')"
      />
    </template>
  </BaseFormField>
</template>
