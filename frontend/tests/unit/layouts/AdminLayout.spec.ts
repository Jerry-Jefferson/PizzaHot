import { flushPromises, mount } from "@vue/test-utils";
import { createPinia, setActivePinia } from "pinia";
import PrimeVue from "primevue/config";
import ToastService from "primevue/toastservice";
import { beforeEach, describe, expect, it, vi } from "vitest";
import { createMemoryHistory, createRouter } from "vue-router";

import LanguageSwitch from "@/components/layout/LanguageSwitch.vue";
import AdminLayout from "@/layouts/AdminLayout.vue";
import { routes } from "@/router/routes";
import * as ordersApi from "@/services/api/orders";
import { useAuthStore } from "@/stores/auth";
import { useLocaleStore } from "@/stores/locale";
import type { User } from "@/types/user.types";
import { LOCALE_STORAGE_KEY } from "@/utils/constants/locale.constants";

vi.mock("@/services/api/orders", () => ({ searchOrders: vi.fn() }));

const ADMIN = { id: "a1", role: "admin", email: "admin@x.io", name: "Ada" } as User;

async function setup() {
  const pinia = createPinia();
  setActivePinia(pinia);
  useAuthStore().user = ADMIN;
  const router = createRouter({ history: createMemoryHistory(), routes });
  await router.push("/admin");
  const wrapper = mount(AdminLayout, {
    slots: { default: "<p>Page</p>" },
    global: { plugins: [pinia, router, PrimeVue, ToastService] },
  });
  await flushPromises();
  return wrapper;
}

const pendingPage = (total: number) => ({ data: [], page: 1, limit: 1, total, totalPages: total });

async function setupWithPendingCount(total: number) {
  vi.mocked(ordersApi.searchOrders).mockResolvedValue(pendingPage(total));
  return setup();
}

beforeEach(() => {
  vi.resetAllMocks();
  localStorage.clear();
});

describe("AdminLayout", () => {
  it("renders the page in the main area", async () => {
    vi.mocked(ordersApi.searchOrders).mockResolvedValue(pendingPage(0));

    expect((await setup()).get("main").text()).toBe("Page");
  });

  it("shows the pending order count in the sidebar and the top bar", async () => {
    vi.mocked(ordersApi.searchOrders).mockResolvedValue(pendingPage(4));
    const wrapper = await setup();

    expect(ordersApi.searchOrders).toHaveBeenCalledWith({ status: "pending", limit: 1 });
    expect(wrapper.get("[data-test='pending-count']").text()).toBe("4");
    expect(wrapper.get("[data-test='pending-pill']").text()).toContain("4 pending");
  });

  it("hides the pending indicators when the count cannot be loaded", async () => {
    vi.mocked(ordersApi.searchOrders).mockRejectedValue(new Error("Network Error"));
    const wrapper = await setup();

    expect(wrapper.find("[data-test='pending-count']").exists()).toBe(false);
    expect(wrapper.find("[data-test='pending-pill']").exists()).toBe(false);
  });

  it("shows the stored language in the switch", async () => {
    localStorage.setItem(LOCALE_STORAGE_KEY, "de");
    const wrapper = await setupWithPendingCount(0);

    expect(wrapper.get("[data-test='language-code']").text()).toBe("DE");
  });

  it("saves a language picked in the switch to the shared store", async () => {
    const wrapper = await setupWithPendingCount(0);

    wrapper.findComponent(LanguageSwitch).vm.$emit("update:modelValue", "de");
    await flushPromises();

    expect(useLocaleStore().locale).toBe("de");
    expect(localStorage.getItem(LOCALE_STORAGE_KEY)).toBe("de");
    expect(wrapper.get("[data-test='language-code']").text()).toBe("DE");
  });
});
