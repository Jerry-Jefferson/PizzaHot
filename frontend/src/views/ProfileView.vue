<script setup lang="ts">
import { storeToRefs } from "pinia";
import { useI18n } from "vue-i18n";
import { useRouter } from "vue-router";

import AccountSummaryCard from "@/components/profile/AccountSummaryCard.vue";
import AvatarUpload from "@/components/profile/AvatarUpload.vue";
import ChangePasswordForm from "@/components/profile/ChangePasswordForm.vue";
import DangerZoneCard from "@/components/profile/DangerZoneCard.vue";
import PersonalInfoForm from "@/components/profile/PersonalInfoForm.vue";
import ProfileHeaderCard from "@/components/profile/ProfileHeaderCard.vue";
import { useAppToast } from "@/composables/common/useAppToast";
import { useConfirmDanger } from "@/composables/common/useConfirmDanger";
import { useAvatarSettings } from "@/composables/profile/useAvatarSettings";
import { useProfileSettings } from "@/composables/profile/useProfileSettings";
import { useAuthStore } from "@/stores/auth";
import { useMyOrdersStore } from "@/stores/my-orders";
import { ROUTES } from "@/utils/constants/routes.constants";
import { logError } from "@/utils/logger";

const { t } = useI18n();

const auth = useAuthStore();
const { user } = storeToRefs(auth);
const router = useRouter();
const { showSuccess } = useAppToast();
const confirmDanger = useConfirmDanger();

const {
  personalInfo,
  passwordForm,
  isSavingPersonalInfo,
  isChangingPassword,
  savePersonalInfo,
  updatePassword,
} = useProfileSettings();

const {
  isAvatarDialogOpen,
  openAvatarDialog,
  isSavingAvatar,
  isRemovingAvatar,
  saveAvatar,
  removeAvatar,
} = useAvatarSettings();

const myOrders = useMyOrdersStore();
const { orderCount: totalOrders } = storeToRefs(myOrders);
myOrders.fetchOrderCount().catch(logError("Profile order count load"));

async function deleteAccount(): Promise<void> {
  await auth.deleteAccount();
  await router.push({ name: ROUTES.SIGN_IN.NAME });
  showSuccess(t("profile.deleteAccount.success"), t("profile.deleteAccount.successDetail"));
}

function confirmDeleteAccount(): void {
  confirmDanger({
    title: t("profile.deleteAccount.title"),
    message: t("profile.deleteAccount.message"),
    confirmLabel: t("profile.deleteAccount.confirm"),
    errorSummary: t("profile.deleteAccount.error"),
    onConfirm: deleteAccount,
  });
}
</script>

<template>
  <section class="mx-auto flex w-full max-w-2xl flex-col gap-6">
    <h1 class="text-page-title">{{ t("profile.title") }}</h1>

    <template v-if="user">
      <ProfileHeaderCard :user="user" @edit-avatar="openAvatarDialog" />
      <AvatarUpload
        v-model:visible="isAvatarDialogOpen"
        :user="user"
        :saving="isSavingAvatar()"
        :removing="isRemovingAvatar()"
        @save="saveAvatar"
        @remove="removeAvatar"
      />

      <PersonalInfoForm
        v-model:name="personalInfo.form.name"
        v-model:surname="personalInfo.form.surname"
        v-model:gender="personalInfo.form.gender"
        :email="user.email"
        :errors="personalInfo.errors.value"
        :form-error="personalInfo.formError.value"
        :loading="isSavingPersonalInfo()"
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
        :loading="isChangingPassword()"
        @blur="passwordForm.touch"
        @submit="updatePassword"
      />

      <DangerZoneCard @delete="confirmDeleteAccount" />
    </template>
  </section>
</template>
