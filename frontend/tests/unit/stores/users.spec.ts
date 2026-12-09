import { createPinia, setActivePinia } from "pinia";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

import * as usersApi from "@/services/api/users";
import { ApiError } from "@/services/errors";
import { resetAllStores } from "@/stores/helpers/reset-stores";
import { useUsersStore } from "@/stores/users";
import type { Paginated } from "@/types/pagination.types";
import type { User } from "@/types/user.types";
import { ADMIN_USERS_PAGE_SIZE } from "@/utils/constants/user.constants";

vi.mock("@/services/api/users", () => ({ listUsers: vi.fn(), getUser: vi.fn() }));

const user = (id: string): User => ({ id, name: `User ${id}`, email: `${id}@x.io` }) as User;

const pageOf = (data: User[], page = 1, total = data.length): Paginated<User> => ({
  data,
  page,
  limit: ADMIN_USERS_PAGE_SIZE,
  total,
  totalPages: Math.max(1, Math.ceil(total / ADMIN_USERS_PAGE_SIZE)),
});

function deferred<T>() {
  let resolve!: (value: T) => void;
  let reject!: (reason: unknown) => void;
  const promise = new Promise<T>((onResolve, onReject) => {
    resolve = onResolve;
    reject = onReject;
  });
  return { promise, resolve, reject };
}

beforeEach(() => {
  setActivePinia(createPinia());
  vi.resetAllMocks();
});

afterEach(() => {
  vi.restoreAllMocks();
});

describe("users store", () => {
  describe("fetchList", () => {
    it("loads a page with defaults and a trimmed empty search", async () => {
      vi.mocked(usersApi.listUsers).mockResolvedValue(pageOf([user("u1")]));
      const store = useUsersStore();

      const loading = store.fetchList({ search: "   " });

      expect(store.isListLoading).toBe(true);
      await loading;
      expect(usersApi.listUsers).toHaveBeenCalledWith({
        page: 1,
        limit: ADMIN_USERS_PAGE_SIZE,
        search: "",
      });
      expect(store.page).toEqual(pageOf([user("u1")]));
      expect(store.isListLoading).toBe(false);
    });

    it("sends a trimmed search", async () => {
      vi.mocked(usersApi.listUsers).mockResolvedValue(pageOf([]));
      const store = useUsersStore();

      await store.fetchList({ page: 2, search: " ada " });

      expect(usersApi.listUsers).toHaveBeenCalledWith({
        page: 2,
        limit: ADMIN_USERS_PAGE_SIZE,
        search: "ada",
      });
    });

    it("keeps the previous page while the next one loads", async () => {
      vi.mocked(usersApi.listUsers).mockResolvedValueOnce(pageOf([user("u1")], 1, 20));
      const store = useUsersStore();
      await store.fetchList({ page: 1 });
      const nextPage = deferred<Paginated<User>>();
      vi.mocked(usersApi.listUsers).mockReturnValueOnce(nextPage.promise);

      const loading = store.fetchList({ page: 2 });

      expect(store.page?.data).toEqual([user("u1")]);
      nextPage.resolve(pageOf([user("u2")], 2, 20));
      await loading;
      expect(store.page?.data).toEqual([user("u2")]);
    });

    it("ignores a response for a query that is no longer the latest", async () => {
      const first = deferred<Paginated<User>>();
      const second = deferred<Paginated<User>>();
      vi.mocked(usersApi.listUsers)
        .mockReturnValueOnce(first.promise)
        .mockReturnValueOnce(second.promise);
      const store = useUsersStore();

      const firstLoading = store.fetchList({ search: "a" });
      const secondLoading = store.fetchList({ search: "ad" });
      second.resolve(pageOf([user("u2")]));
      await secondLoading;
      first.resolve(pageOf([user("u1")]));
      await firstLoading;

      expect(store.page?.data).toEqual([user("u2")]);
      expect(store.isListLoading).toBe(false);
    });

    it("stores the error and keeps the previously loaded page", async () => {
      const failure = new Error("Network Error");
      vi.mocked(usersApi.listUsers)
        .mockResolvedValueOnce(pageOf([user("u1")]))
        .mockRejectedValueOnce(failure);
      const store = useUsersStore();

      await store.fetchList({ page: 1 });
      await store.fetchList({ page: 2 });

      expect(store.listError).toBe(failure);
      expect(store.page?.data).toEqual([user("u1")]);
    });
  });

  describe("fetchCustomersCount", () => {
    it("counts users with the customer role", async () => {
      vi.mocked(usersApi.listUsers).mockResolvedValue(pageOf([user("u1")], 1, 128));
      const store = useUsersStore();

      const loading = store.fetchCustomersCount();

      expect(store.isCustomersCountLoading).toBe(true);
      await loading;
      expect(usersApi.listUsers).toHaveBeenCalledWith({ page: 1, limit: 1, role: "user" });
      expect(store.customersCount).toBe(128);
      expect(store.isCustomersCountLoading).toBe(false);
    });

    it("logs a failure and keeps the count unknown", async () => {
      const consoleError = vi.spyOn(console, "error").mockImplementation(() => undefined);
      vi.mocked(usersApi.listUsers).mockRejectedValue(new Error("Forbidden"));
      const store = useUsersStore();

      await store.fetchCustomersCount();

      expect(store.customersCount).toBeNull();
      expect(store.isCustomersCountLoading).toBe(false);
      expect(consoleError).toHaveBeenCalledOnce();
    });
  });

  describe("ensureUsers", () => {
    it("looks up each distinct id once and skips null ids", async () => {
      vi.mocked(usersApi.getUser).mockImplementation((id) => Promise.resolve(user(id)));
      const store = useUsersStore();

      await store.ensureUsers(["u1", null, "u2", "u1"]);

      expect(usersApi.getUser).toHaveBeenCalledTimes(2);
      expect(store.byId.get("u1")).toEqual(user("u1"));
      expect(store.byId.get("u2")).toEqual(user("u2"));
    });

    it("does not look up users that are already known", async () => {
      vi.mocked(usersApi.getUser).mockImplementation((id) => Promise.resolve(user(id)));
      const store = useUsersStore();
      await store.ensureUsers(["u1"]);

      await store.ensureUsers(["u1", "u2"]);

      expect(usersApi.getUser).toHaveBeenCalledTimes(2);
      expect(usersApi.getUser).toHaveBeenLastCalledWith("u2");
    });

    it("does not look up a user again while the first lookup is in flight", async () => {
      const lookup = deferred<User>();
      vi.mocked(usersApi.getUser).mockReturnValue(lookup.promise);
      const store = useUsersStore();

      const firstLookup = store.ensureUsers(["u1"]);
      const secondLookup = store.ensureUsers(["u1"]);
      lookup.resolve(user("u1"));
      await Promise.all([firstLookup, secondLookup]);

      expect(usersApi.getUser).toHaveBeenCalledTimes(1);
      expect(store.byId.get("u1")).toEqual(user("u1"));
    });

    it.each([
      [400, "VALIDATION_FAILED"],
      [404, "USER_NOT_FOUND"],
    ])(
      "stores a user as null and does not retry it when the lookup fails with %s",
      async (status, code) => {
        vi.mocked(usersApi.getUser).mockRejectedValue(new ApiError("Not found", { status, code }));
        const store = useUsersStore();

        await store.ensureUsers(["gone"]);
        await store.ensureUsers(["gone"]);

        expect(store.byId.has("gone")).toBe(true);
        expect(store.byId.get("gone")).toBeNull();
        expect(usersApi.getUser).toHaveBeenCalledTimes(1);
      }
    );

    it("stores a user as null when the lookup fails temporarily", async () => {
      vi.mocked(usersApi.getUser).mockRejectedValue(
        new ApiError("Server error", { status: 500, code: "INTERNAL_ERROR" })
      );
      const store = useUsersStore();

      await store.ensureUsers(["u1"]);

      expect(store.byId.has("u1")).toBe(true);
      expect(store.byId.get("u1")).toBeNull();
    });

    it("retries a temporarily failed lookup on the next call", async () => {
      vi.mocked(usersApi.getUser)
        .mockRejectedValueOnce(new Error("Network Error"))
        .mockResolvedValueOnce(user("u1"));
      const store = useUsersStore();
      await store.ensureUsers(["u1"]);

      await store.ensureUsers(["u1"]);

      expect(usersApi.getUser).toHaveBeenCalledTimes(2);
      expect(store.byId.get("u1")).toEqual(user("u1"));
    });

    it("stops retrying once the lookup has succeeded", async () => {
      vi.mocked(usersApi.getUser)
        .mockRejectedValueOnce(new Error("Network Error"))
        .mockResolvedValueOnce(user("u1"));
      const store = useUsersStore();
      await store.ensureUsers(["u1"]);
      await store.ensureUsers(["u1"]);

      await store.ensureUsers(["u1"]);

      expect(usersApi.getUser).toHaveBeenCalledTimes(2);
    });
  });

  describe("$reset", () => {
    it("clears the list, count and known users when every store is reset", async () => {
      vi.mocked(usersApi.listUsers).mockResolvedValue(pageOf([user("u1")], 1, 3));
      vi.mocked(usersApi.getUser).mockImplementation((id) => Promise.resolve(user(id)));
      const store = useUsersStore();
      await store.fetchList({ page: 1 });
      await store.fetchCustomersCount();
      await store.ensureUsers(["u1"]);

      resetAllStores();

      expect(store.page).toBeNull();
      expect(store.customersCount).toBeNull();
      expect(store.byId.size).toBe(0);
    });

    it("drops a lookup that finishes after the reset and allows a fresh one", async () => {
      const staleLookup = deferred<User>();
      vi.mocked(usersApi.getUser)
        .mockReturnValueOnce(staleLookup.promise)
        .mockResolvedValueOnce(user("u1"));
      const store = useUsersStore();

      const lookingUp = store.ensureUsers(["u1"]);
      store.$reset();
      staleLookup.resolve({ ...user("u1"), name: "Previous session" });
      await lookingUp;

      expect(store.byId.has("u1")).toBe(false);

      await store.ensureUsers(["u1"]);

      expect(store.byId.get("u1")).toEqual(user("u1"));
    });

    it("keeps the same known-users map so earlier references stay valid", async () => {
      vi.mocked(usersApi.getUser).mockImplementation((id) => Promise.resolve(user(id)));
      const store = useUsersStore();
      await store.ensureUsers(["u1"]);
      const knownUsers = store.byId;

      store.$reset();

      expect(store.byId).toBe(knownUsers);
      expect(knownUsers.size).toBe(0);
    });

    it("does not let a stale lookup release the same id looked up again after the reset", async () => {
      const staleLookup = deferred<User>();
      const freshLookup = deferred<User>();
      vi.mocked(usersApi.getUser)
        .mockReturnValueOnce(staleLookup.promise)
        .mockReturnValueOnce(freshLookup.promise);
      const store = useUsersStore();
      const staleLoading = store.ensureUsers(["u1"]);
      store.$reset();
      const freshLoading = store.ensureUsers(["u1"]);
      staleLookup.resolve(user("u1"));
      await staleLoading;

      const duplicateLoading = store.ensureUsers(["u1"]);
      freshLookup.resolve(user("u1"));
      await Promise.all([freshLoading, duplicateLoading]);

      expect(usersApi.getUser).toHaveBeenCalledTimes(2);
      expect(store.byId.get("u1")).toEqual(user("u1"));
    });
  });
});
