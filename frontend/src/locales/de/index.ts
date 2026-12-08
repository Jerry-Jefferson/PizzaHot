import type { MessageSchema } from "@/locales/en";

import admin from "./admin.json";
import auth from "./auth.json";
import cart from "./cart.json";
import checkout from "./checkout.json";
import common from "./common.json";
import errors from "./errors.json";
import format from "./format.json";
import menu from "./menu.json";
import nav from "./nav.json";
import orders from "./orders.json";
import pizza from "./pizza.json";
import profile from "./profile.json";
import status from "./status.json";
import user from "./user.json";
import validation from "./validation.json";

export const de = {
  ...admin,
  ...auth,
  ...cart,
  ...checkout,
  ...common,
  ...errors,
  ...format,
  ...menu,
  ...nav,
  ...orders,
  ...pizza,
  ...profile,
  ...status,
  ...user,
  ...validation,
} satisfies MessageSchema;
