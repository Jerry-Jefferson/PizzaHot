import { createPinia, setActivePinia } from "pinia";
import { beforeEach, describe, expect, it, vi } from "vitest";

import * as promocodesApi from "@/services/api/promocodes";
import { ApiError } from "@/services/errors";
import { resetAllStores } from "@/stores/helpers/reset-stores";
import { usePromocodesStore } from "@/stores/promocodes";
import type { Promocode, PromocodePayload } from "@/types/promocode.types";

vi.mock("@/services/api/promocodes", () => ({
  listPromocodes: vi.fn(),
  createPromocode: vi.fn(),
  updatePromocode: vi.fn(),
  deletePromocode: vi.fn(),
  restorePromocode: vi.fn(),
}));

const promocode = (id: string, overrides: Partial<Promocode> = {}): Promocode => ({
  id,
  code: id.toUpperCase(),
  discount: 20,
  discountMode: "percentage",
  validTill: "2026-12-31T23:59:59.999Z",
  createdAt: "2026-11-01T00:00:00.000Z",
  updatedAt: "2026-11-01T00:00:00.000Z",
  deletedAt: null,
  ...overrides,
});

const PAYLOAD: PromocodePayload = {
  code: "WELCOME25",
  discount: 25,
  discountMode: "percentage",
  validTill: "2027-01-31T23:59:59.999Z",
};

const DELETED_AT = "2026-11-10T00:00:00.000Z";

function deferred<T>() {
  let resolve!: (value: T) => void;
  let reject!: (reason: unknown) => void;
  const promise = new Promise<T>((onResolve, onReject) => {
    resolve = onResolve;
    reject = onReject;
  });
  return { promise, resolve, reject };
}

const apiCalls = () =>
  (
    [
      ["update", promocodesApi.updatePromocode],
      ["delete", promocodesApi.deletePromocode],
      ["restore", promocodesApi.restorePromocode],
      ["create", promocodesApi.createPromocode],
    ] as const
  )
    .flatMap(([name, fn]) =>
      vi.mocked(fn).mock.invocationCallOrder.map((order) => ({ name, order }))
    )
    .sort((left, right) => left.order - right.order)
    .map(({ name }) => name);

async function loadedStore(promocodes: Promocode[]) {
  vi.mocked(promocodesApi.listPromocodes).mockResolvedValueOnce(promocodes);
  const store = usePromocodesStore();
  await store.fetchAll();
  vi.mocked(promocodesApi.listPromocodes).mockClear();
  return store;
}

beforeEach(() => {
  setActivePinia(createPinia());
  vi.resetAllMocks();
  vi.mocked(promocodesApi.listPromocodes).mockResolvedValue([]);
  vi.mocked(promocodesApi.updatePromocode).mockImplementation((id) =>
    Promise.resolve(promocode(id))
  );
  vi.mocked(promocodesApi.restorePromocode).mockImplementation((id) =>
    Promise.resolve(promocode(id))
  );
  vi.mocked(promocodesApi.deletePromocode).mockResolvedValue();
  vi.mocked(promocodesApi.createPromocode).mockResolvedValue(promocode("new"));
});

describe("promocodes store", () => {
  describe("fetchAll", () => {
    it("loads every promo code", async () => {
      vi.mocked(promocodesApi.listPromocodes).mockResolvedValue([promocode("c1")]);
      const store = usePromocodesStore();

      const loading = store.fetchAll();

      expect(store.isLoading).toBe(true);
      await loading;
      expect(store.items).toEqual([promocode("c1")]);
      expect(store.isLoading).toBe(false);
      expect(store.error).toBeNull();
    });

    it("stores the error and keeps the previously loaded codes", async () => {
      const failure = new Error("Network Error");
      const store = await loadedStore([promocode("c1")]);
      vi.mocked(promocodesApi.listPromocodes).mockRejectedValueOnce(failure);

      await store.fetchAll();

      expect(store.error).toBe(failure);
      expect(store.items).toEqual([promocode("c1")]);
      expect(store.isLoading).toBe(false);
    });

    it("ignores a list response that is no longer the latest", async () => {
      const older = deferred<Promocode[]>();
      const newer = deferred<Promocode[]>();
      vi.mocked(promocodesApi.listPromocodes)
        .mockReturnValueOnce(older.promise)
        .mockReturnValueOnce(newer.promise);
      const store = usePromocodesStore();

      const olderLoading = store.fetchAll();
      const newerLoading = store.fetchAll();
      newer.resolve([promocode("c1", { deletedAt: DELETED_AT })]);
      await newerLoading;
      older.resolve([promocode("c1")]);
      await olderLoading;

      expect(store.items).toEqual([promocode("c1", { deletedAt: DELETED_AT })]);
      expect(store.isLoading).toBe(false);
    });
  });

  describe("setActive", () => {
    it.each([
      [false, "deletePromocode"],
      [true, "restorePromocode"],
    ] as const)("switching active to %s calls %s", async (active, apiName) => {
      const store = await loadedStore([promocode("c1")]);

      await store.setActive("c1", active);

      expect(promocodesApi[apiName]).toHaveBeenCalledWith("c1");
    });

    it("updates the list before the server answers", async () => {
      const request = deferred<undefined>();
      vi.mocked(promocodesApi.deletePromocode).mockReturnValue(request.promise);
      const store = await loadedStore([promocode("c1"), promocode("c2")]);

      const toggling = store.setActive("c1", false);

      expect(store.items?.[0]?.deletedAt).not.toBeNull();
      expect(store.items?.[1]?.deletedAt).toBeNull();
      request.resolve(undefined);
      await toggling;
    });

    it("rolls the code back and rethrows when the server refuses", async () => {
      const failure = new Error("Server error");
      vi.mocked(promocodesApi.restorePromocode).mockRejectedValue(failure);
      const before = [promocode("c1", { deletedAt: DELETED_AT })];
      const store = await loadedStore(before);
      const refetch = deferred<Promocode[]>();
      vi.mocked(promocodesApi.listPromocodes).mockReturnValueOnce(refetch.promise);

      const toggling = store.setActive("c1", true).catch((error: unknown) => error);
      await vi.waitFor(() => {
        expect(promocodesApi.listPromocodes).toHaveBeenCalled();
      });

      expect(store.items).toEqual(before);
      refetch.resolve(before);
      expect(await toggling).toBe(failure);
    });

    it("rolls back only the code that failed when toggles overlap", async () => {
      const failingDelete = deferred<undefined>();
      const pendingDelete = deferred<undefined>();
      vi.mocked(promocodesApi.deletePromocode)
        .mockReturnValueOnce(failingDelete.promise)
        .mockReturnValueOnce(pendingDelete.promise);
      const store = await loadedStore([promocode("c1"), promocode("c2")]);
      const refetch = deferred<Promocode[]>();
      vi.mocked(promocodesApi.listPromocodes).mockReturnValue(refetch.promise);

      const failingToggle = store.setActive("c1", false).catch((error: unknown) => error);
      const pendingToggle = store.setActive("c2", false);
      failingDelete.reject(new Error("Server error"));
      await vi.waitFor(() => {
        expect(promocodesApi.listPromocodes).toHaveBeenCalled();
      });

      expect(store.items?.[0]?.deletedAt).toBeNull();
      expect(store.items?.[1]?.deletedAt).not.toBeNull();
      pendingDelete.resolve(undefined);
      refetch.resolve([promocode("c1"), promocode("c2", { deletedAt: DELETED_AT })]);
      await Promise.all([failingToggle, pendingToggle]);
    });

    it.each([
      ["success", () => Promise.resolve()],
      ["failure", () => Promise.reject(new Error("Server error"))],
    ])("refetches the list after %s", async (_outcome, deleteResult) => {
      vi.mocked(promocodesApi.deletePromocode).mockImplementation(deleteResult);
      const store = await loadedStore([promocode("c1")]);
      vi.mocked(promocodesApi.listPromocodes).mockResolvedValue([
        promocode("c1", { deletedAt: DELETED_AT }),
      ]);

      await store.setActive("c1", false).catch(() => undefined);

      expect(promocodesApi.listPromocodes).toHaveBeenCalledTimes(1);
    });
  });

  describe("save", () => {
    it("creates a new promo code and refetches the list", async () => {
      const store = usePromocodesStore();

      await store.save({ payload: PAYLOAD });

      expect(promocodesApi.createPromocode).toHaveBeenCalledWith(PAYLOAD);
      expect(apiCalls()).toEqual(["create"]);
      expect(promocodesApi.listPromocodes).toHaveBeenCalledTimes(1);
    });

    it("only sends PUT when the Active switch is unchanged", async () => {
      const store = usePromocodesStore();

      await store.save({ payload: PAYLOAD, existing: promocode("c1"), active: true });

      expect(promocodesApi.updatePromocode).toHaveBeenCalledWith("c1", PAYLOAD);
      expect(apiCalls()).toEqual(["update"]);
    });

    it("sends PUT then DELETE when an active code is switched off", async () => {
      const store = usePromocodesStore();

      await store.save({ payload: PAYLOAD, existing: promocode("c1"), active: false });

      expect(promocodesApi.deletePromocode).toHaveBeenCalledWith("c1");
      expect(apiCalls()).toEqual(["update", "delete"]);
    });

    it("restores and retries once when an inactive code is switched on", async () => {
      vi.mocked(promocodesApi.updatePromocode)
        .mockRejectedValueOnce(
          new ApiError("Promocode not found", { status: 404, code: "PROMOCODE_NOT_FOUND" })
        )
        .mockResolvedValueOnce(promocode("c1"));
      const store = usePromocodesStore();

      await store.save({
        payload: PAYLOAD,
        existing: promocode("c1", { deletedAt: DELETED_AT }),
        active: true,
      });

      expect(apiCalls()).toEqual(["update", "restore", "update"]);
    });

    it("does not restore an inactive code that stays switched off", async () => {
      const notFound = new ApiError("Promocode not found", {
        status: 404,
        code: "PROMOCODE_NOT_FOUND",
      });
      vi.mocked(promocodesApi.updatePromocode).mockRejectedValue(notFound);
      const store = usePromocodesStore();

      await expect(
        store.save({
          payload: PAYLOAD,
          existing: promocode("c1", { deletedAt: DELETED_AT }),
          active: false,
        })
      ).rejects.toBe(notFound);

      expect(apiCalls()).toEqual(["update"]);
    });

    it("does not switch the code when the PUT fails", async () => {
      const taken = new ApiError("Promocode with this code already exists", {
        status: 409,
        code: "PROMOCODE_CODE_TAKEN",
      });
      vi.mocked(promocodesApi.updatePromocode).mockRejectedValue(taken);
      const store = usePromocodesStore();

      await expect(
        store.save({ payload: PAYLOAD, existing: promocode("c1"), active: false })
      ).rejects.toBe(taken);

      expect(apiCalls()).toEqual(["update"]);
    });

    it("refetches the list even when a later step fails", async () => {
      vi.mocked(promocodesApi.deletePromocode).mockRejectedValue(new Error("Server error"));
      const store = usePromocodesStore();

      await expect(
        store.save({ payload: PAYLOAD, existing: promocode("c1"), active: false })
      ).rejects.toThrow("Server error");

      expect(promocodesApi.listPromocodes).toHaveBeenCalledTimes(1);
    });
  });

  describe("$reset", () => {
    it("clears the promo codes when every store is reset", async () => {
      vi.mocked(promocodesApi.listPromocodes).mockRejectedValueOnce(new Error("Network Error"));
      const store = await loadedStore([promocode("c1")]);
      await store.fetchAll();

      resetAllStores();

      expect(store.items).toBeNull();
      expect(store.error).toBeNull();
      expect(store.isLoading).toBe(false);
    });
  });
});
