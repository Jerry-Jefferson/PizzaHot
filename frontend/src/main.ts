import "./assets/styles/main.css";
import "primeicons/primeicons.css";

import { createPinia } from "pinia";
import PrimeVue from "primevue/config";
import ConfirmationService from "primevue/confirmationservice";
import ToastService from "primevue/toastservice";
import { createApp } from "vue";

import App from "./App.vue";
import { createAppI18n } from "./i18n";
import { bundlesFor, loadMessages } from "./i18n/load-messages";
import { errorHandlerPlugin } from "./plugins/error-handler";
import { primeVueOptions } from "./plugins/primevue";
import router from "./router";
import { logError } from "./utils/logger";

const i18n = createAppI18n();

router.beforeEach((to) =>
  loadMessages(i18n.global, i18n.global.locale.value, bundlesFor(to)).catch(
    logError("Locale messages load")
  )
);

createApp(App)
  .use(createPinia())
  .use(router)
  .use(i18n)
  .use(PrimeVue, primeVueOptions)
  .use(ToastService)
  .use(errorHandlerPlugin, i18n)
  .use(ConfirmationService)
  .mount("#app");
