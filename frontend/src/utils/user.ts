import type { Order } from "@/types/order.types";
import type { User } from "@/types/user.types";
import { DELETED_USER_LABEL, UNKNOWN_USER_LABEL } from "@/utils/constants/user.constants";

export function getFullName(user: Partial<Pick<User, "name" | "surname">>): string {
  return [user.name, user.surname]
    .map((part) => part?.trim())
    .filter(Boolean)
    .join(" ");
}

export function getUserDisplayName(user: Pick<User, "name" | "surname" | "email">): string {
  return getFullName(user) || user.email;
}

export function findOrderCustomer(
  customers: ReadonlyMap<string, User | null>,
  order: Pick<Order, "userId">
): User | null | undefined {
  return order.userId === null ? undefined : customers.get(order.userId);
}

export function getCustomerLabel(
  userId: string | null,
  customer: User | null | undefined
): string | undefined {
  if (userId === null) {
    return DELETED_USER_LABEL;
  }
  if (customer === null) {
    return UNKNOWN_USER_LABEL;
  }
  return customer ? getUserDisplayName(customer) : undefined;
}
