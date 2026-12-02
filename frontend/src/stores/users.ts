import { acceptHMRUpdate, defineStore } from "pinia";
import { ref } from "vue";

import * as usersApi from "@/services/api/users";
import type { Paginated } from "@/types/pagination.types";
import { Role, type User, type UserListQuery } from "@/types/user.types";
import { ADMIN_USERS_PAGE_SIZE } from "@/utils/constants/user.constants";
import { logError } from "@/utils/logger";

import { registerStoreReset } from "./reset-stores";

function normalizeListQuery(query: UserListQuery): UserListQuery {
  const search = query.search?.trim() ?? "";
  return {
    page: query.page ?? 1,
    limit: query.limit ?? ADMIN_USERS_PAGE_SIZE,
    ...(search && { search }),
  };
}

export const useUsersStore = defineStore("users", () => {
  const page = ref<Paginated<User> | null>(null);
  const isListLoading = ref(false);
  const listError = ref<unknown>(null);
  const customersCount = ref<number | null>(null);
  const isCustomersCountLoading = ref(false);
  const byId = ref(new Map<string, User | null>());

  let latestListRequest: object | null = null;
  let lookupGeneration = {};
  const inFlightIds = new Set<string>();

  async function fetchList(query: UserListQuery): Promise<void> {
    const request = {};
    latestListRequest = request;
    // Paging and searching outpace responses; only the latest request may write state.
    const isLatest = (): boolean => request === latestListRequest;
    isListLoading.value = true;
    listError.value = null;
    try {
      const result = await usersApi.listUsers(normalizeListQuery(query));
      if (isLatest()) {
        page.value = result;
      }
    } catch (error) {
      if (isLatest()) {
        listError.value = error;
      }
    } finally {
      if (isLatest()) {
        isListLoading.value = false;
      }
    }
  }

  async function fetchCustomersCount(): Promise<void> {
    isCustomersCountLoading.value = true;
    try {
      const result = await usersApi.listUsers({ page: 1, limit: 1, role: Role.USER });
      customersCount.value = result.total;
    } catch (error) {
      logError("Customers count")(error);
    } finally {
      isCustomersCountLoading.value = false;
    }
  }

  async function lookUpUser(id: string, generation: object): Promise<void> {
    let user: User | null;
    try {
      user = await usersApi.getUser(id);
    } catch {
      user = null;
    }
    if (generation === lookupGeneration) {
      inFlightIds.delete(id);
      byId.value.set(id, user);
    }
  }

  async function ensureUsers(ids: readonly (string | null)[]): Promise<void> {
    const missingIds = [...new Set(ids)].filter(
      (id): id is string => id !== null && !byId.value.has(id) && !inFlightIds.has(id)
    );
    missingIds.forEach((id) => inFlightIds.add(id));
    const generation = lookupGeneration;
    await Promise.all(missingIds.map((id) => lookUpUser(id, generation)));
  }

  function $reset(): void {
    latestListRequest = null;
    lookupGeneration = {};
    inFlightIds.clear();
    page.value = null;
    isListLoading.value = false;
    listError.value = null;
    customersCount.value = null;
    isCustomersCountLoading.value = false;
    byId.value = new Map();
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
