import type { MessageKey } from "@/locales/en";
import type { Order } from "@/types/order.types";
import type { User } from "@/types/user.types";

interface InitialsSource {
  name?: string | null;
  surname?: string | null;
  email?: string | null;
}

const firstLetter = (value?: string | null): string => value?.trim().charAt(0) ?? "";

export function getFullName(user: Partial<Pick<User, "name" | "surname">>): string {
  return [user.name, user.surname]
    .map((part) => part?.trim())
    .filter(Boolean)
    .join(" ");
}

export function getUserDisplayName(user: Pick<User, "name" | "surname" | "email">): string {
  return getFullName(user) || user.email;
}

export function getInitials({ name, surname, email }: InitialsSource): string {
  const fromName = firstLetter(name) + firstLetter(surname);
  if (fromName) {
    return fromName.toUpperCase();
  }
  return (firstLetter(email) || "?").toUpperCase();
}

export function findOrderCustomer(
  customers: ReadonlyMap<string, User | null>,
  order: Pick<Order, "userId">
): User | null | undefined {
  return order.userId === null ? undefined : customers.get(order.userId);
}

export function getCustomerLabel(
  userId: string | null,
  customer: User | null | undefined,
  t: (key: MessageKey) => string
): string | undefined {
  if (userId === null) {
    return t("user.deleted");
  }
  if (customer === null) {
    return t("user.unknown");
  }
  return customer ? getUserDisplayName(customer) : undefined;
}
