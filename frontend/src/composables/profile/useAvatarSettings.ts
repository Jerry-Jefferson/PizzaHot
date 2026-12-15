import { type Ref, ref } from "vue";
import { useI18n } from "vue-i18n";

import { useAction } from "@/composables/common/useAction";
import { useAppToast } from "@/composables/common/useAppToast";
import { useAuthStore } from "@/stores/auth";

interface AvatarSettings {
  isAvatarDialogOpen: Ref<boolean>;
  openAvatarDialog: () => void;
  isSavingAvatar: () => boolean;
  isRemovingAvatar: () => boolean;
  saveAvatar: (file: File) => Promise<void>;
  removeAvatar: () => Promise<void>;
}

export function useAvatarSettings(): AvatarSettings {
  const { t } = useI18n();
  const auth = useAuthStore();
  const { showSuccess, showError } = useAppToast();

  const isAvatarDialogOpen = ref(false);
  const { run: uploadAvatar, isRunning: isSavingAvatar } = useAction(auth.uploadAvatar);
  const { run: deleteAvatar, isRunning: isRemovingAvatar } = useAction(auth.removeAvatar);

  function openAvatarDialog(): void {
    isAvatarDialogOpen.value = true;
  }

  function isBusy(): boolean {
    return isSavingAvatar() || isRemovingAvatar();
  }

  async function saveAvatar(file: File): Promise<void> {
    if (isBusy()) {
      return;
    }
    try {
      await uploadAvatar(file);
      isAvatarDialogOpen.value = false;
      showSuccess(t("profile.avatar.updated"));
    } catch (error) {
      showError(error, t("profile.avatar.uploadFailed"));
    }
  }

  async function removeAvatar(): Promise<void> {
    if (isBusy()) {
      return;
    }
    try {
      await deleteAvatar();
      isAvatarDialogOpen.value = false;
      showSuccess(t("profile.avatar.removed"));
    } catch (error) {
      showError(error, t("profile.avatar.removeFailed"));
    }
  }

  return {
    isAvatarDialogOpen,
    openAvatarDialog,
    isSavingAvatar,
    isRemovingAvatar,
    saveAvatar,
    removeAvatar,
  };
}
