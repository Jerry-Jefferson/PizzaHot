<script setup lang="ts">
import { storeToRefs } from "pinia";
import { useI18n } from "vue-i18n";

import AdminPageHeader from "@/components/admin/AdminPageHeader.vue";
import AdminProfileHeader from "@/components/admin/AdminProfileHeader.vue";
import AvatarUpload from "@/components/profile/AvatarUpload.vue";
import ChangePasswordForm from "@/components/profile/ChangePasswordForm.vue";
import PersonalInfoForm from "@/components/profile/PersonalInfoForm.vue";
import { useAvatarSettings } from "@/composables/profile/useAvatarSettings";
import { useProfileSettings } from "@/composables/profile/useProfileSettings";
import { useAuthStore } from "@/stores/auth";

const { t } = useI18n();

const { user } = storeToRefs(useAuthStore());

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
</script>

<template>
  <section class="flex max-w-3xl flex-col gap-6">
    <AdminPageHeader :title="t('admin.profile.title')" :subtitle="t('admin.profile.subtitle')" />

    <template v-if="user">
      <AdminProfileHeader :user="user" @edit-avatar="openAvatarDialog" />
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
        :email-hint="t('user.emailHint.admin')"
        :errors="personalInfo.errors.value"
        :form-error="personalInfo.formError.value"
        :loading="isSavingPersonalInfo()"
        @blur="personalInfo.touch"
        @submit="savePersonalInfo"
      />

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
    </template>
  </section>
</template>
