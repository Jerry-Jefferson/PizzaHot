import { storeToRefs } from "pinia";
import type { ComputedRef } from "vue";

import { useAction } from "@/composables/common/useAction";
import { useAppToast } from "@/composables/common/useAppToast";
import { useChangePasswordForm } from "@/composables/profile/useChangePasswordForm";
import { usePersonalInfoForm } from "@/composables/profile/usePersonalInfoForm";
import { useAuthStore } from "@/stores/auth";

interface ProfileSettings {
  personalInfo: ReturnType<typeof usePersonalInfoForm>;
  passwordForm: ReturnType<typeof useChangePasswordForm>;
  isSavingPersonalInfo: ComputedRef<boolean>;
  isChangingPassword: ComputedRef<boolean>;
  savePersonalInfo: () => Promise<void>;
  updatePassword: () => Promise<void>;
}

export function useProfileSettings(): ProfileSettings {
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

  return {
    personalInfo,
    passwordForm,
    isSavingPersonalInfo,
    isChangingPassword,
    savePersonalInfo,
    updatePassword,
  };
}
