import { useToast } from "primevue/usetoast";
import type { Plugin } from "vue";

import type { AppI18n } from "@/i18n";
import { TOAST_LIFE_MS } from "@/utils/constants/ui.constants";
import { logError } from "@/utils/logger";

export const errorHandlerPlugin: Plugin<[AppI18n]> = {
  install(app, i18n) {
    const toast = app.runWithContext(() => useToast());
    app.config.errorHandler = (error, _instance, info) => {
      logError(`vue:${info}`)(error);
      toast.add({
        severity: "error",
        summary: i18n.global.t("errors.genericTitle"),
        life: TOAST_LIFE_MS,
      });
    };
  },
};
