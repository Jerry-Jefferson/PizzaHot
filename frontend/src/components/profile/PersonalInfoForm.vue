<script setup lang="ts">
import { computed } from "vue";
import { useI18n } from "vue-i18n";

import BaseButton from "@/components/base/BaseButton.vue";
import BaseCard from "@/components/base/BaseCard.vue";
import BaseFormAlert from "@/components/base/BaseFormAlert.vue";
import BaseFormField from "@/components/base/BaseFormField.vue";
import BaseInput from "@/components/base/BaseInput.vue";
import BaseSelect from "@/components/base/BaseSelect.vue";
import type { Gender, PersonalInfoErrors, PersonalInfoField } from "@/types/user.types";
import { GENDER_LABEL_KEYS, GENDERS } from "@/utils/constants/user.constants";

interface PersonalInfoFormProps {
  email: string;
  emailHint?: string;
  errors?: PersonalInfoErrors;
  formError?: string | null;
  loading?: boolean;
}

interface PersonalInfoFormEmits {
  submit: [];
  blur: [field: PersonalInfoField];
}

const {
  email,
  emailHint,
  errors = {},
  formError = null,
  loading,
} = defineProps<PersonalInfoFormProps>();
const emit = defineEmits<PersonalInfoFormEmits>();

const name = defineModel<string>("name", { required: true });
const surname = defineModel<string>("surname", { required: true });
const gender = defineModel<Gender | "">("gender", { required: true });

const { t } = useI18n();

const resolvedEmailHint = computed(() => emailHint ?? t("user.emailHint.customer"));

const genderOptions = computed<{ label: string; value: Gender | "" }[]>(() => [
  { label: t("profile.personalInfo.genderNotSpecified"), value: "" },
  ...GENDERS.map((value) => ({ label: t(GENDER_LABEL_KEYS[value]), value })),
]);
</script>

<template>
  <BaseCard>
    <template #header>
      <h2 class="text-section-title">{{ t("profile.personalInfo.title") }}</h2>
    </template>

    <form class="flex flex-col gap-5" novalidate @submit.prevent="emit('submit')">
      <BaseFormAlert v-if="formError" :message="formError" />

      <div class="grid gap-5 sm:grid-cols-2">
        <BaseFormField
          v-slot="{ id, invalid, describedBy }"
          input-id="profile-name"
          :label="t('profile.personalInfo.firstName')"
          :error="errors.name"
        >
          <BaseInput
            :id="id"
            v-model="name"
            icon="pi pi-user"
            autocomplete="given-name"
            :invalid="invalid"
            :aria-describedby="describedBy"
            @blur="emit('blur', 'name')"
          />
        </BaseFormField>

        <BaseFormField
          v-slot="{ id, invalid, describedBy }"
          input-id="profile-surname"
          :label="t('profile.personalInfo.lastName')"
          :error="errors.surname"
        >
          <BaseInput
            :id="id"
            v-model="surname"
            autocomplete="family-name"
            :invalid="invalid"
            :aria-describedby="describedBy"
            @blur="emit('blur', 'surname')"
          />
        </BaseFormField>
      </div>

      <BaseFormField
        v-slot="{ id, invalid }"
        input-id="profile-gender"
        :label="t('profile.personalInfo.gender')"
        :error="errors.gender"
      >
        <BaseSelect :id="id" v-model="gender" :options="genderOptions" :invalid="invalid" />
      </BaseFormField>

      <BaseFormField
        v-slot="{ id, describedBy }"
        input-id="profile-email"
        :label="t('profile.personalInfo.email')"
        :hint="resolvedEmailHint"
      >
        <BaseInput
          :id="id"
          :model-value="email"
          type="email"
          icon="pi pi-envelope"
          disabled
          readonly
          :aria-describedby="describedBy"
        />
      </BaseFormField>

      <div class="flex justify-end">
        <BaseButton type="submit" :label="t('common.saveChanges')" :loading="loading" />
      </div>
    </form>
  </BaseCard>
</template>
