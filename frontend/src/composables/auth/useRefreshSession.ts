import { useI18n } from "vue-i18n";
import { useRoute, useRouter } from "vue-router";

import { useAction } from "@/composables/common/useAction";
import { useAppToast } from "@/composables/common/useAppToast";
import { useAuthStore } from "@/stores/auth";
import { ROUTES } from "@/utils/constants/routes.constants";

interface RefreshSession {
  isRefreshing: () => boolean;
  refreshSession: () => Promise<void>;
}

export function useRefreshSession(): RefreshSession {
  const { t } = useI18n();
  const auth = useAuthStore();
  const route = useRoute();
  const router = useRouter();
  const { showSuccess, showError } = useAppToast();

  async function restoreAndReport(): Promise<void> {
    await auth.restoreSession();
    if (!auth.user) {
      await router.push({ name: ROUTES.SIGN_IN.NAME, query: { redirect: route.fullPath } });
    } else if (auth.isEmailVerified) {
      showSuccess(t("auth.verification.verified"), t("auth.verification.verifiedDetail"));
    }
  }

  const { run: restore, isRunning: isRefreshing } = useAction(restoreAndReport);

  async function refreshSession(): Promise<void> {
    if (isRefreshing()) {
      return;
    }
    try {
      await restore();
    } catch (error) {
      showError(error, t("auth.verification.refreshError"));
    }
  }

  return { isRefreshing, refreshSession };
}
