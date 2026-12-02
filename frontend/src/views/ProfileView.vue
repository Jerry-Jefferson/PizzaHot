<script setup lang="ts">
import { storeToRefs } from "pinia";
import { useRouter } from "vue-router";

import AccountSummaryCard from "@/components/profile/AccountSummaryCard.vue";
import ChangePasswordForm from "@/components/profile/ChangePasswordForm.vue";
import DangerZoneCard from "@/components/profile/DangerZoneCard.vue";
import PersonalInfoForm from "@/components/profile/PersonalInfoForm.vue";
import ProfileHeaderCard from "@/components/profile/ProfileHeaderCard.vue";
import { useAction } from "@/composables/common/useAction";
import { useAppToast } from "@/composables/common/useAppToast";
import { useConfirmDanger } from "@/composables/common/useConfirmDanger";
import { useChangePasswordForm } from "@/composables/profile/useChangePasswordForm";
import { usePersonalInfoForm } from "@/composables/profile/usePersonalInfoForm";
import { useAuthStore } from "@/stores/auth";
import { useMyOrdersStore } from "@/stores/my-orders";
import { ROUTES } from "@/utils/constants/routes.constants";
import { logError } from "@/utils/logger";

const auth = useAuthStore();
const { user } = storeToRefs(auth);
const router = useRouter();
const { showSuccess } = useAppToast();
const confirmDanger = useConfirmDanger();

const personalInfo = usePersonalInfoForm(user);
const { run: updateProfile, isRunning: isSavingPersonalInfo } = useAction(auth.updateProfile);

const passwordForm = useChangePasswordForm();
const { run: changePassword, isRunning: isChangingPassword } = useAction(auth.changePassword);

const myOrders = useMyOrdersStore();
const { orderCount: totalOrders } = storeToRefs(myOrders);
myOrders.fetchOrderCount().catch(logError("Profile order count load"));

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

async function deleteAccount(): Promise<void> {
  await auth.deleteAccount();
  await router.push({ name: ROUTES.SIGN_IN.NAME });
  showSuccess("Account deleted", "We're sorry to see you go");
}

function confirmDeleteAccount(): void {
  confirmDanger({
    title: "Delete account?",
    message:
      "This will permanently delete your account and sign you out. This action cannot be undone.",
    confirmLabel: "Delete account",
    onConfirm: deleteAccount,
  });
}
</script>

<template>
  <section class="mx-auto flex w-full max-w-2xl flex-col gap-6">
    <h1 class="text-page-title">My Profile</h1>

    <template v-if="user">
      <ProfileHeaderCard :user="user" />

      <PersonalInfoForm
        v-model:name="personalInfo.form.name"
        v-model:surname="personalInfo.form.surname"
        v-model:gender="personalInfo.form.gender"
        :email="user.email"
        :errors="personalInfo.errors.value"
        :form-error="personalInfo.formError.value"
        :loading="isSavingPersonalInfo"
        @blur="personalInfo.touch"
        @submit="savePersonalInfo"
      />

      <AccountSummaryCard :total-orders="totalOrders" :member-since="user.createdAt" />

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

      <DangerZoneCard @delete="confirmDeleteAccount" />
    </template>
  </section>
</template>
