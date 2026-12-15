import { useToast } from "primevue/usetoast";
import { useI18n } from "vue-i18n";

import { TOAST_LIFE_MS } from "@/utils/constants/ui.constants";
import { getErrorMessage } from "@/utils/errors";

interface AppToast {
  showSuccess: (summary: string, detail?: string) => void;
  showError: (error: unknown, summary?: string) => void;
}

export function useAppToast(): AppToast {
  const toast = useToast();
  const i18n = useI18n();
  const { t } = i18n;

  return {
    showSuccess: (summary, detail) => {
      toast.add({ severity: "success", summary, detail, life: TOAST_LIFE_MS });
    },
    showError: (error, summary = t("errors.genericTitle")) => {
      const detail = typeof error === "string" ? error : getErrorMessage(error, i18n);
      toast.add({ severity: "error", summary, detail, life: TOAST_LIFE_MS });
    },
  };
}
