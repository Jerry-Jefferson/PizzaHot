import { storeToRefs } from "pinia";
import { usePrimeVue } from "primevue/config";
import { watch } from "vue";
import { useI18n } from "vue-i18n";
import { useRoute } from "vue-router";

import { bundlesFor, loadMessages } from "@/i18n/load-messages";
import { PRIMEVUE_LOCALES } from "@/i18n/primevue-locales";
import { useLocaleStore } from "@/stores/locale";
import type { Locale } from "@/types/locale.types";
import { formatDocumentTitle } from "@/utils/document-title";
import { logError } from "@/utils/logger";

export function useLocaleSync(): void {
  const { locale } = storeToRefs(useLocaleStore());
  const i18n = useI18n({ useScope: "global" });
  const primevue = usePrimeVue();
  const route = useRoute();

  async function applyLocale(value: Locale): Promise<void> {
    await loadMessages(i18n, value, bundlesFor(route)).catch(logError("Locale messages load"));
    if (value !== locale.value) {
      return;
    }
    i18n.locale.value = value;
    document.documentElement.lang = value;
    primevue.config.locale = PRIMEVUE_LOCALES[value];
  }

  watch(
    locale,
    (value) => {
      applyLocale(value).catch(logError("Locale sync"));
    },
    { immediate: true }
  );

  watch(
    [i18n.locale, () => route.name],
    () => {
      const { titleKey } = route.meta;
      document.title = formatDocumentTitle(titleKey ? i18n.t(titleKey) : undefined);
    },
    { immediate: true }
  );
}
