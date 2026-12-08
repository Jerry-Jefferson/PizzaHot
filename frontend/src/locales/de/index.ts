import type { MessageSchema } from "@/locales/en";

import admin from "./admin.json";
import cart from "./cart.json";
import common from "./common.json";
import format from "./format.json";
import menu from "./menu.json";
import nav from "./nav.json";
import pizza from "./pizza.json";

export const de = {
  ...common,
  ...nav,
  ...format,
  ...pizza,
  ...menu,
  ...cart,
  ...admin,
} satisfies MessageSchema;
