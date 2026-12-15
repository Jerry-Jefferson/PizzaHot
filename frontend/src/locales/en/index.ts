import type { en as accountMessages } from "./account";
import type adminMessages from "./admin.json";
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

export const en = {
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
};

export type CoreMessages = typeof en;
export type AccountMessages = typeof accountMessages;
export type AdminMessages = typeof adminMessages;
export type MessageSchema = CoreMessages & AccountMessages & AdminMessages;

type MessagePaths<T> = {
  [K in keyof T & string]: T[K] extends string ? K : `${K}.${MessagePaths<T[K]>}`;
}[keyof T & string];

export type MessageKey = MessagePaths<MessageSchema>;
