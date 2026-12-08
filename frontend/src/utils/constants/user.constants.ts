import type { MessageKey } from "@/locales/en";
import type { StatusTone } from "@/types/ui.types";
import { Gender, Role } from "@/types/user.types";

export const GENDER_LABEL_KEYS: Record<Gender, MessageKey> = {
  [Gender.MALE]: "status.gender.male",
  [Gender.FEMALE]: "status.gender.female",
};

export const GENDERS = Object.values(Gender);

export const ADMIN_USERS_PAGE_SIZE = 10;

export const ROLE_META: Record<Role, { labelKey: MessageKey; tone: StatusTone }> = {
  [Role.ADMIN]: { labelKey: "status.role.admin", tone: "primary" },
  [Role.USER]: { labelKey: "status.role.customer", tone: "neutral" },
};
