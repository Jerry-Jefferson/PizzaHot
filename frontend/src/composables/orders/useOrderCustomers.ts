import { storeToRefs } from "pinia";
import { computed, type MaybeRefOrGetter, type Ref, toValue, watch } from "vue";

import { useUsersStore } from "@/stores/users";
import type { Order } from "@/types/order.types";
import type { User } from "@/types/user.types";
import { logError } from "@/utils/logger";
import { findOrderCustomer } from "@/utils/user";

interface OrderCustomers {
  customers: Readonly<Ref<Map<string, User | null>>>;
  customerOf: (order: Pick<Order, "userId">) => User | null | undefined;
}

export function useOrderCustomers(
  orders: MaybeRefOrGetter<readonly Pick<Order, "userId">[]>
): OrderCustomers {
  const usersStore = useUsersStore();
  const { byId: customers } = storeToRefs(usersStore);

  const customerIds = computed(() => toValue(orders).map((order) => order.userId));
  watch(
    customerIds,
    (ids) => {
      usersStore.ensureUsers(ids).catch(logError("Order customers load"));
    },
    { immediate: true }
  );

  function customerOf(order: Pick<Order, "userId">): User | null | undefined {
    return findOrderCustomer(customers.value, order);
  }

  return { customers, customerOf };
}
