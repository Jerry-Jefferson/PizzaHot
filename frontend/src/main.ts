import "./assets/styles/main.css";
import "primeicons/primeicons.css";

import { createPinia } from "pinia";
import PrimeVue from "primevue/config";
import ConfirmationService from "primevue/confirmationservice";
import ToastService from "primevue/toastservice";
import { createApp } from "vue";

import App from "./App.vue";
import { createAppI18n } from "./i18n";
import { errorHandlerPlugin } from "./plugins/error-handler";
import { primeVueOptions } from "./plugins/primevue";
import router from "./router";

createApp(App)
  .use(createPinia())
  .use(router)
  .use(createAppI18n())
  .use(PrimeVue, primeVueOptions)
  .use(ToastService)
  .use(errorHandlerPlugin)
  .use(ConfirmationService)
  .mount("#app");
