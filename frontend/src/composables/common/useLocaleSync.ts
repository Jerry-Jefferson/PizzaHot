import { storeToRefs } from "pinia";
import { usePrimeVue } from "primevue/config";
import { watch } from "vue";
import { useI18n } from "vue-i18n";
import { useRoute } from "vue-router";

import { PRIMEVUE_LOCALES } from "@/i18n/primevue-locales";
import { useLocaleStore } from "@/stores/locale";
import { formatDocumentTitle } from "@/utils/document-title";

export function useLocaleSync(): void {
  const { locale } = storeToRefs(useLocaleStore());
  const { locale: i18nLocale, t } = useI18n({ useScope: "global" });
  const primevue = usePrimeVue();
  const route = useRoute();

  watch(
    locale,
    (value) => {
      i18nLocale.value = value;
      document.documentElement.lang = value;
      primevue.config.locale = PRIMEVUE_LOCALES[value];
    },
    { immediate: true }
  );

  watch(
    [locale, () => route.name],
    () => {
      const { titleKey } = route.meta;
      document.title = formatDocumentTitle(titleKey ? t(titleKey) : undefined);
    },
    { immediate: true }
  );
}
