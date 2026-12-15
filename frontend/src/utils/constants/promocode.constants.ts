import type { MessageKey } from "@/locales/en";
import { DiscountMode, type PromocodeState } from "@/types/promocode.types";
import type { StatusTone } from "@/types/ui.types";

export const ADMIN_PROMOCODES_PAGE_SIZE = 10;

export const PROMOCODE_CODE_MAX_LENGTH = 50;

export const MAX_PERCENTAGE_DISCOUNT = 100;

export const PROMOCODE_STATE_META: Record<
  PromocodeState,
  { labelKey: MessageKey; tone: StatusTone }
> = {
  active: { labelKey: "status.promocode.active", tone: "success" },
  expired: { labelKey: "status.promocode.expired", tone: "danger" },
  inactive: { labelKey: "status.promocode.inactive", tone: "processing" },
};

export const DISCOUNT_MODE_LABEL_KEYS: Record<DiscountMode, MessageKey> = {
  [DiscountMode.PERCENTAGE]: "status.discountMode.percentage",
  [DiscountMode.FIXED_AMOUNT]: "status.discountMode.fixedAmount",
};

export const DISCOUNT_MODES = Object.values(DiscountMode);
