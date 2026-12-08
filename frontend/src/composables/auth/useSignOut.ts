import { useI18n } from "vue-i18n";
import { useRouter } from "vue-router";

import { useAppToast } from "@/composables/common/useAppToast";
import { useAuthStore } from "@/stores/auth";
import { ROUTES } from "@/utils/constants/routes.constants";

export function useSignOut(): { signOut: () => Promise<void> } {
  const { t } = useI18n();
  const auth = useAuthStore();
  const router = useRouter();
  const { showError } = useAppToast();

  async function signOut(): Promise<void> {
    try {
      await auth.signOut();
    } catch (error) {
      showError(error, t("auth.signOutError"));
    }
    await router.push({ name: ROUTES.SIGN_IN.NAME });
  }

  return { signOut };
}
