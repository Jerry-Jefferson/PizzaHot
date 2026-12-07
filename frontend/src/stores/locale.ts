import { acceptHMRUpdate, defineStore } from "pinia";
import { ref } from "vue";

import type { Locale, LocaleOption } from "@/types/locale.types";
import { LOCALE_OPTIONS } from "@/utils/constants/locale.constants";
import { readStoredLocale, writeStoredLocale } from "@/utils/locale";

export const useLocaleStore = defineStore("locale", () => {
  const locale = ref<Locale>(readStoredLocale());
  const options: readonly LocaleOption[] = LOCALE_OPTIONS;

  function setLocale(next: Locale): void {
    if (next === locale.value) {
      return;
    }
    locale.value = next;
    writeStoredLocale(next);
  }

  return { locale, options, setLocale };
});

if (import.meta.hot) {
  import.meta.hot.accept(acceptHMRUpdate(useLocaleStore, import.meta.hot));
}
