import type { AccountMessages } from "@/locales/en";

import checkout from "./checkout.json";
import orders from "./orders.json";
import profile from "./profile.json";

export const de = {
  ...checkout,
  ...orders,
  ...profile,
} satisfies AccountMessages;
