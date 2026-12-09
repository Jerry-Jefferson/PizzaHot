import { config } from "@vue/test-utils";
import type { App } from "vue";

import { createTestI18n } from "./helpers/i18n";

config.global.plugins.push({
  install(app: App) {
    app.use(createTestI18n("en"));
  },
});
