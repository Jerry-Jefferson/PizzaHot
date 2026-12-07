import { acceptHMRUpdate, defineStore } from "pinia";
import { ref } from "vue";

import * as usersApi from "@/services/api/users";
import type { Paginated } from "@/types/pagination.types";
import { Role, type User, type UserListQuery } from "@/types/user.types";
import { ADMIN_USERS_PAGE_SIZE } from "@/utils/constants/user.constants";
import { isNotFoundError } from "@/utils/errors";

import { createLatestRequest } from "./helpers/latest-request";
import { createTotalLoader } from "./helpers/load-total";
import { registerStoreReset } from "./helpers/reset-stores";

function normalizeListQuery(query: UserListQuery): UserListQuery {
  return {
    page: query.page ?? 1,
    limit: query.limit ?? ADMIN_USERS_PAGE_SIZE,
    search: query.search?.trim() ?? "",
  };
}

export const useUsersStore = defineStore("users", () => {
  const page = ref<Paginated<User> | null>(null);
  const isListLoading = ref(false);
  const listError = ref<unknown>(null);
  const customersCount = ref<number | null>(null);
  const isCustomersCountLoading = ref(false);
  const byId = ref(new Map<string, User | null>());

  const listRequest = createLatestRequest({ isLoading: isListLoading, error: listError });
  let lookupGeneration = {};
  const inFlightIds = new Set<string>();
  const retryableIds = new Set<string>();

  function fetchList(query: UserListQuery): Promise<void> {
    return listRequest.run(
      () => usersApi.listUsers(normalizeListQuery(query)),
      (result) => {
        page.value = result;
      }
    );
  }

  const customersCountLoader = createTotalLoader({
    request: () => usersApi.listUsers({ page: 1, limit: 1, role: Role.USER }),
    total: customersCount,
    context: "Customers count",
    isLoading: isCustomersCountLoading,
  });

  function fetchCustomersCount(): Promise<void> {
    return customersCountLoader.load();
  }

  async function lookUpUser(id: string, generation: object): Promise<void> {
    let user: User | null = null;
    let isRetryable = false;
    try {
      user = await usersApi.getUser(id);
    } catch (error) {
      isRetryable = !isNotFoundError(error);
    } finally {
      // After a reset the same id may already be in flight again for the new generation.
      if (generation === lookupGeneration) {
        inFlightIds.delete(id);
      }
    }
    if (generation !== lookupGeneration) {
      return;
    }
    byId.value.set(id, user);
    if (isRetryable) {
      retryableIds.add(id);
    } else {
      retryableIds.delete(id);
    }
  }

  async function ensureUsers(ids: readonly (string | null)[]): Promise<void> {
    const missingIds = [...new Set(ids)].filter(
      (id): id is string =>
        id !== null && !inFlightIds.has(id) && (!byId.value.has(id) || retryableIds.has(id))
    );
    missingIds.forEach((id) => inFlightIds.add(id));
    const generation = lookupGeneration;
    await Promise.all(missingIds.map((id) => lookUpUser(id, generation)));
  }

  function $reset(): void {
    listRequest.cancel();
    customersCountLoader.cancel();
    lookupGeneration = {};
    inFlightIds.clear();
    retryableIds.clear();
    page.value = null;
    listError.value = null;
    customersCount.value = null;
    byId.value.clear();
  }

  registerStoreReset("users", $reset);

  return {
    page,
    isListLoading,
    listError,
    customersCount,
    isCustomersCountLoading,
    byId,
    fetchList,
    fetchCustomersCount,
    ensureUsers,
    $reset,
  };
});

if (import.meta.hot) {
  import.meta.hot.accept(acceptHMRUpdate(useUsersStore, import.meta.hot));
}
