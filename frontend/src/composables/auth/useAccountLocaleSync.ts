import { watch } from "vue";

import { useAuthStore } from "@/stores/auth";
import { useLocaleStore } from "@/stores/locale";
import { logError } from "@/utils/logger";

export function useAccountLocaleSync(): void {
  const authStore = useAuthStore();
  const localeStore = useLocaleStore();

  watch(
    () => localeStore.locale,
    (locale) => {
      if (authStore.isAuthenticated) {
        authStore.updateLocale(locale).catch(logError("Locale sync"));
      }
    }
  );
}
