import type { CoreMessages } from "@/locales/en";

import auth from "./auth.json";
import cart from "./cart.json";
import common from "./common.json";
import errors from "./errors.json";
import menu from "./menu.json";
import nav from "./nav.json";
import pizza from "./pizza.json";
import status from "./status.json";
import user from "./user.json";
import validation from "./validation.json";

export const de = {
  ...auth,
  ...cart,
  ...common,
  ...errors,
  ...menu,
  ...nav,
  ...pizza,
  ...status,
  ...user,
  ...validation,
} satisfies CoreMessages;
