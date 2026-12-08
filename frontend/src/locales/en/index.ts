import admin from "./admin.json";
import cart from "./cart.json";
import common from "./common.json";
import format from "./format.json";
import menu from "./menu.json";
import nav from "./nav.json";
import pizza from "./pizza.json";

export const en = {
  ...common,
  ...nav,
  ...format,
  ...pizza,
  ...menu,
  ...cart,
  ...admin,
};

export type MessageSchema = typeof en;

type MessagePaths<T> = {
  [K in keyof T & string]: T[K] extends string ? K : `${K}.${MessagePaths<T[K]>}`;
}[keyof T & string];

export type MessageKey = MessagePaths<MessageSchema>;
