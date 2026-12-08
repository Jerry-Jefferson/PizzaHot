<script setup lang="ts">
import { useI18n } from "vue-i18n";

import BaseFormField from "@/components/base/BaseFormField.vue";
import BaseInput from "@/components/base/BaseInput.vue";
import { ADDRESS_MAX } from "@/utils/constants/limits.constants";

interface DeliveryAddressFieldProps {
  error?: string;
}

interface DeliveryAddressFieldEmits {
  blur: [];
}

const { error } = defineProps<DeliveryAddressFieldProps>();
const emit = defineEmits<DeliveryAddressFieldEmits>();

const { t } = useI18n();

const model = defineModel<string>({ required: true });
</script>

<template>
  <BaseFormField
    input-id="checkout-address"
    :label="t('checkout.address.label')"
    :error="error"
    required
  >
    <template #default="{ id, invalid, describedBy }">
      <BaseInput
        :id="id"
        v-model="model"
        icon="pi pi-map-marker"
        :placeholder="t('checkout.address.placeholder')"
        autocomplete="street-address"
        :maxlength="ADDRESS_MAX"
        :invalid="invalid"
        :aria-describedby="describedBy"
        @blur="emit('blur')"
      />
    </template>
  </BaseFormField>
</template>
