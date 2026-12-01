<script setup lang="ts">
import { storeToRefs } from "pinia";

import AdminPageHeader from "@/components/admin/AdminPageHeader.vue";
import AdminProfileHeader from "@/components/admin/AdminProfileHeader.vue";
import ChangePasswordForm from "@/components/profile/ChangePasswordForm.vue";
import PersonalInfoForm from "@/components/profile/PersonalInfoForm.vue";
import { useAction } from "@/composables/common/useAction";
import { useAppToast } from "@/composables/common/useAppToast";
import { useChangePasswordForm } from "@/composables/profile/useChangePasswordForm";
import { usePersonalInfoForm } from "@/composables/profile/usePersonalInfoForm";
import { useAuthStore } from "@/stores/auth";
import { ADMIN_EMAIL_HINT } from "@/utils/constants/user.constants";

const auth = useAuthStore();
const { user } = storeToRefs(auth);
const { showSuccess } = useAppToast();

const personalInfo = usePersonalInfoForm(user);
const { run: updateProfile, isRunning: isSavingPersonalInfo } = useAction(auth.updateProfile);

const passwordForm = useChangePasswordForm();
const { run: changePassword, isRunning: isChangingPassword } = useAction(auth.changePassword);

async function savePersonalInfo(): Promise<void> {
  if (isSavingPersonalInfo.value || !(await personalInfo.validate())) {
    return;
  }
  try {
    await updateProfile(personalInfo.toPayload());
    showSuccess("Profile updated");
  } catch (error) {
    personalInfo.applyServerError(error);
  }
}

async function updatePassword(): Promise<void> {
  if (isChangingPassword.value || !(await passwordForm.validate())) {
    return;
  }
  try {
    await changePassword(passwordForm.toPayload());
    passwordForm.reset();
    showSuccess("Password updated");
  } catch (error) {
    passwordForm.applyServerError(error);
  }
}
</script>

<template>
  <section class="flex max-w-3xl flex-col gap-6">
    <AdminPageHeader title="Profile" subtitle="Manage your account details" />

    <template v-if="user">
      <AdminProfileHeader :user="user" />

      <PersonalInfoForm
        v-model:name="personalInfo.form.name"
        v-model:surname="personalInfo.form.surname"
        v-model:gender="personalInfo.form.gender"
        :email="user.email"
        :email-hint="ADMIN_EMAIL_HINT"
        :errors="personalInfo.errors.value"
        :form-error="personalInfo.formError.value"
        :loading="isSavingPersonalInfo"
        @blur="personalInfo.touch"
        @submit="savePersonalInfo"
      />

      <ChangePasswordForm
        v-model:current-password="passwordForm.form.currentPassword"
        v-model:new-password="passwordForm.form.newPassword"
        v-model:confirm-password="passwordForm.form.confirmPassword"
        :errors="passwordForm.errors.value"
        :form-error="passwordForm.formError.value"
        :loading="isChangingPassword"
        @blur="passwordForm.touch"
        @submit="updatePassword"
      />
    </template>
  </section>
</template>
