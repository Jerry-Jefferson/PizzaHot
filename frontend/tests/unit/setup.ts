import { config } from "@vue/test-utils";
import type { App } from "vue";

import { createAppI18n } from "@/i18n";

config.global.plugins.push({
  install(app: App) {
    app.use(createAppI18n("en"));
  },
});
