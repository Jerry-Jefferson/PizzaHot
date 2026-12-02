import { describe, expect, it } from "vitest";
import { ref } from "vue";

import { usePagedList } from "@/composables/common/usePagedList";
import type { Paginated } from "@/types/pagination.types";

interface Row {
  id: string;
}

const paginated = (data: Row[], overrides: Partial<Paginated<Row>> = {}): Paginated<Row> => ({
  data,
  page: 1,
  limit: 10,
  total: data.length,
  totalPages: data.length > 0 ? 1 : 0,
  ...overrides,
});

function setup(initial: { page?: Paginated<Row> | null; isLoading?: boolean; error?: unknown }) {
  const page = ref<Paginated<Row> | null>(initial.page ?? null);
  const isLoading = ref(initial.isLoading ?? false);
  const error = ref<unknown>(initial.error ?? null);
  return { page, isLoading, error, list: usePagedList({ page, isLoading, error }) };
}

describe("usePagedList", () => {
  it("exposes the rows and counts of the loaded page", () => {
    const { list } = setup({ page: paginated([{ id: "a" }], { total: 21, totalPages: 3 }) });

    expect(list.rows.value).toEqual([{ id: "a" }]);
    expect(list.total.value).toBe(21);
    expect(list.totalPages.value).toBe(3);
    expect(list.isLoaded.value).toBe(true);
    expect(list.isEmpty.value).toBe(false);
  });

  it("is pending while the first page is loading", () => {
    const { list } = setup({ isLoading: true });

    expect(list.isPending.value).toBe(true);
    expect(list.rows.value).toEqual([]);
    expect(list.total.value).toBe(0);
    expect(list.totalPages.value).toBe(0);
    expect(list.isLoaded.value).toBe(false);
  });

  it("is not pending while a loaded page refetches", () => {
    const { list } = setup({ page: paginated([{ id: "a" }]), isLoading: true });

    expect(list.isPending.value).toBe(false);
  });

  it("reports a load error only when no page has loaded", () => {
    const { list, page } = setup({ error: new Error("Network Error") });

    expect(list.hasLoadError.value).toBe(true);

    page.value = paginated([{ id: "a" }]);

    expect(list.hasLoadError.value).toBe(false);
    expect(list.isLoaded.value).toBe(false);
  });

  it("is empty when a loaded page has no rows", () => {
    const { list } = setup({ page: paginated([]) });

    expect(list.isEmpty.value).toBe(true);
  });

  it("is not empty before the first page arrives", () => {
    const { list } = setup({});

    expect(list.isEmpty.value).toBe(false);
  });

  it("accepts getters as sources", () => {
    const page = ref<Paginated<Row> | null>(paginated([{ id: "a" }]));

    const list = usePagedList({ page: () => page.value, isLoading: () => false, error: () => null });

    expect(list.rows.value).toEqual([{ id: "a" }]);
  });
});
