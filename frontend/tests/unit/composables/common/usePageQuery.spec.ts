import { flushPromises, mount } from "@vue/test-utils";
import { describe, expect, it } from "vitest";
import { defineComponent, type WritableComputedRef } from "vue";
import { createMemoryHistory, createRouter } from "vue-router";

import { usePageQuery } from "@/composables/common/usePageQuery";

async function setup(path = "/list") {
  const router = createRouter({
    history: createMemoryHistory(),
    routes: [{ path: "/list", component: { render: () => null } }],
  });
  await router.push(path);
  let page!: WritableComputedRef<number>;
  mount(
    defineComponent({
      setup: () => {
        page = usePageQuery();
        return () => null;
      },
    }),
    { global: { plugins: [router] } }
  );
  return { page, router };
}

describe("usePageQuery", () => {
  it("is the first page when the URL has no page", async () => {
    const { page } = await setup();

    expect(page.value).toBe(1);
  });

  it("reads the page from the URL", async () => {
    const { page } = await setup("/list?page=3");

    expect(page.value).toBe(3);
  });

  it("writes the page to the URL and keeps the other query values", async () => {
    const { page, router } = await setup("/list?search=ada");

    page.value = 2;
    await flushPromises();

    expect(router.currentRoute.value.query).toEqual({ search: "ada", page: "2" });
  });

  it("leaves the page out of the URL for the first page", async () => {
    const { page, router } = await setup("/list?page=4&search=ada");

    page.value = 1;
    await flushPromises();

    expect(router.currentRoute.value.query).toEqual({ search: "ada" });
  });
});
