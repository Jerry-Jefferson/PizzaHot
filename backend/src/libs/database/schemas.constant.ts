export const SERVICE_SCHEMA = {
  identity: "identity",
  catalog: "catalog",
  cart: "cart",
  ordering: "ordering",
  promocode: "promocode",
  analytics: "analytics",
} as const;

export type ServiceSchema = (typeof SERVICE_SCHEMA)[keyof typeof SERVICE_SCHEMA];
