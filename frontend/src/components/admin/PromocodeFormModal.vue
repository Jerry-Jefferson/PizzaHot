<script setup lang="ts">
import DatePicker from "primevue/datepicker";
import InputNumber from "primevue/inputnumber";
import ToggleSwitch from "primevue/toggleswitch";
import { computed } from "vue";
import { useI18n } from "vue-i18n";

import BaseButton from "@/components/base/BaseButton.vue";
import BaseFormAlert from "@/components/base/BaseFormAlert.vue";
import BaseFormField from "@/components/base/BaseFormField.vue";
import BaseInput from "@/components/base/BaseInput.vue";
import BaseModal from "@/components/base/BaseModal.vue";
import BaseSelect from "@/components/base/BaseSelect.vue";
import { useFormat } from "@/composables/common/useFormat";
import type { Locale } from "@/types/locale.types";
import {
  DiscountMode,
  type PromocodeField,
  type PromocodeFormErrors,
  type PromocodeFormMode,
} from "@/types/promocode.types";
import type { DatePickerValue } from "@/types/ui.types";
import {
  DISCOUNT_MODE_LABEL_KEYS,
  DISCOUNT_MODES,
  MAX_PERCENTAGE_DISCOUNT,
  PROMOCODE_CODE_MAX_LENGTH,
} from "@/utils/constants/promocode.constants";
import { toSingleDate } from "@/utils/format";
import { startOfTomorrow } from "@/utils/promocode";

interface PromocodeFormModalProps {
  mode: PromocodeFormMode;
  errors?: PromocodeFormErrors;
  formError?: string | null;
  saving?: boolean;
}

interface PromocodeFormModalEmits {
  submit: [];
  blur: [field: PromocodeField];
}

const { mode, errors = {}, formError = null, saving } = defineProps<PromocodeFormModalProps>();
const emit = defineEmits<PromocodeFormModalEmits>();

const visible = defineModel<boolean>("visible", { required: true });
const code = defineModel<string>("code", { required: true });
const discount = defineModel<number | null>("discount", { required: true });
const discountMode = defineModel<DiscountMode>("discountMode", { required: true });
const validTill = defineModel<Date | null>("validTill", { required: true });
const isActive = defineModel<boolean>("isActive", { default: true });

const DATE_PICKER_FORMATS: Record<Locale, string> = { en: "M d, yy", de: "d. M yy" };

const { t } = useI18n();
const { locale, intlLocale, currencyAffix, percentAffix, formatPercent, formatWholePrice } =
  useFormat();

const discountModeOptions = computed(() =>
  DISCOUNT_MODES.map((value) => ({ label: t(DISCOUNT_MODE_LABEL_KEYS[value]), value }))
);

const isEditing = computed(() => mode === "edit");
const isPercentage = computed(() => discountMode.value === DiscountMode.PERCENTAGE);
const minDate = computed(() => (isEditing.value ? undefined : startOfTomorrow()));
const discountAffix = computed(() =>
  isPercentage.value ? percentAffix.value : currencyAffix.value
);
const discountPlaceholder = computed(() =>
  isPercentage.value ? formatPercent(20) : formatWholePrice(10)
);

function updateCode(value: string): void {
  code.value = value.toUpperCase();
}

function updateValidTill(value: DatePickerValue): void {
  validTill.value = toSingleDate(value);
}
</script>

<template>
  <BaseModal
    v-model:visible="visible"
    :header="
      isEditing ? t('admin.promocodes.form.editTitle') : t('admin.promocodes.form.createTitle')
    "
    width-class="max-w-md"
    :persistent="saving"
  >
    <form
      class="flex flex-col gap-4"
      novalidate
      data-test="promocode-form"
      @submit.prevent="emit('submit')"
    >
      <BaseFormAlert v-if="formError" :message="formError" />

      <BaseFormField
        v-slot="{ id, invalid, describedBy }"
        input-id="promocode-code"
        :label="t('admin.promocodes.form.code')"
        required
        :error="errors.code"
      >
        <BaseInput
          :id="id"
          :model-value="code"
          icon="pi pi-tag"
          :placeholder="t('admin.promocodes.form.codePlaceholder')"
          :maxlength="PROMOCODE_CODE_MAX_LENGTH"
          :invalid="invalid"
          :disabled="saving"
          :aria-describedby="describedBy"
          class="font-mono uppercase"
          @update:model-value="updateCode"
          @blur="emit('blur', 'code')"
        />
      </BaseFormField>

      <div class="grid gap-4 sm:grid-cols-2">
        <BaseFormField
          v-slot="{ id, invalid, describedBy }"
          input-id="promocode-discount"
          :label="t('admin.promocodes.form.discountValue')"
          required
          :error="errors.discount"
        >
          <InputNumber
            v-model="discount"
            :input-id="id"
            :min="1"
            :max="isPercentage ? MAX_PERCENTAGE_DISCOUNT : undefined"
            :max-fraction-digits="0"
            :use-grouping="false"
            :locale="intlLocale"
            :prefix="discountAffix.prefix || undefined"
            :suffix="discountAffix.suffix || undefined"
            :placeholder="discountPlaceholder"
            :invalid="invalid"
            :disabled="saving"
            :aria-describedby="describedBy"
            fluid
            @blur="emit('blur', 'discount')"
          />
        </BaseFormField>

        <BaseFormField
          input-id="promocode-discount-mode"
          :label="t('admin.promocodes.form.discountType')"
        >
          <BaseSelect
            id="promocode-discount-mode"
            :model-value="discountMode"
            :options="discountModeOptions"
            :disabled="saving"
            @update:model-value="discountMode = $event ?? discountMode"
          />
        </BaseFormField>
      </div>

      <BaseFormField
        v-slot="{ id, invalid, describedBy }"
        input-id="promocode-valid-till"
        :label="t('admin.promocodes.form.expiresOn')"
        required
        :error="errors.validTill"
      >
        <DatePicker
          :model-value="validTill"
          :input-id="id"
          show-icon
          icon-display="input"
          :date-format="DATE_PICKER_FORMATS[locale]"
          :placeholder="t('admin.promocodes.form.datePlaceholder')"
          :min-date="minDate"
          :invalid="invalid"
          :disabled="saving"
          :aria-describedby="describedBy"
          fluid
          @update:model-value="updateValidTill"
          @blur="emit('blur', 'validTill')"
        />
      </BaseFormField>

      <div
        v-if="isEditing"
        class="flex items-center justify-between gap-4 rounded-xl bg-card-subtle px-4 py-3"
        data-test="promocode-active"
      >
        <label for="promocode-active" class="flex flex-col">
          <span class="text-label">{{ t("admin.promocodes.form.active") }}</span>
          <span class="text-caption">{{ t("admin.promocodes.form.activeHint") }}</span>
        </label>
        <ToggleSwitch v-model="isActive" input-id="promocode-active" :disabled="saving" />
      </div>

      <div class="flex justify-end gap-2 pt-2">
        <BaseButton
          variant="secondary"
          :label="t('common.cancel')"
          :disabled="saving"
          @click="visible = false"
        />
        <BaseButton
          type="submit"
          :label="isEditing ? t('common.saveChanges') : t('admin.promocodes.form.submitCreate')"
          :loading="saving"
          data-test="promocode-submit"
        />
      </div>
    </form>
  </BaseModal>
</template>
