import { flushPromises, mount } from "@vue/test-utils";
import { createPinia, setActivePinia } from "pinia";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { defineComponent } from "vue";

import { useAccountLocaleSync } from "@/composables/auth/useAccountLocaleSync";
import * as usersApi from "@/services/api/users";
import { useAuthStore } from "@/stores/auth";
import { useLocaleStore } from "@/stores/locale";
import type { User } from "@/types/user.types";

vi.mock("@/services/api/users", () => ({ updateMyLocale: vi.fn() }));

const user = (overrides: Partial<User> = {}): User => ({
  id: "u1",
  role: "user",
  email: "mario@x.io",
  name: "Mario",
  surname: null,
  gender: null,
  image: null,
  isEmailVerified: true,
  locale: "en",
  createdAt: "2026-01-01T00:00:00.000Z",
  updatedAt: "2026-01-01T00:00:00.000Z",
  ...overrides,
});

function setup(signedInUser: User | null) {
  const pinia = createPinia();
  setActivePinia(pinia);
  useAuthStore().user = signedInUser;
  const wrapper = mount(
    defineComponent({
      setup: () => {
        useAccountLocaleSync();
        return () => null;
      },
    }),
    { global: { plugins: [pinia] } }
  );
  return { wrapper, localeStore: useLocaleStore() };
}

beforeEach(() => {
  localStorage.clear();
  vi.resetAllMocks();
});

afterEach(() => {
  localStorage.clear();
  vi.restoreAllMocks();
});

describe("useAccountLocaleSync", () => {
  it("does not touch the account on start", async () => {
    setup(user({ locale: "de" }));

    await flushPromises();

    expect(usersApi.updateMyLocale).not.toHaveBeenCalled();
  });

  it("saves a language switch to the signed-in account", async () => {
    vi.mocked(usersApi.updateMyLocale).mockResolvedValue(user({ locale: "de" }));
    const { localeStore } = setup(user());

    localeStore.setLocale("de");
    await flushPromises();

    expect(usersApi.updateMyLocale).toHaveBeenCalledWith("de");
    expect(useAuthStore().user?.locale).toBe("de");
  });

  it("saves every switch, even back to the language the account had", async () => {
    vi.mocked(usersApi.updateMyLocale).mockResolvedValue(user());
    const { localeStore } = setup(user());

    localeStore.setLocale("de");
    await flushPromises();
    localeStore.setLocale("en");
    await flushPromises();

    expect(vi.mocked(usersApi.updateMyLocale).mock.calls).toEqual([["de"], ["en"]]);
  });

  it("keeps a guest's switch on the device only", async () => {
    const { localeStore } = setup(null);

    localeStore.setLocale("de");
    await flushPromises();

    expect(usersApi.updateMyLocale).not.toHaveBeenCalled();
  });

  it("logs a failed save without breaking the switch", async () => {
    const error = new Error("Boom");
    vi.mocked(usersApi.updateMyLocale).mockRejectedValue(error);
    const consoleError = vi.spyOn(console, "error").mockImplementation(() => undefined);
    const { localeStore } = setup(user());

    localeStore.setLocale("de");
    await flushPromises();

    expect(consoleError).toHaveBeenCalledWith("[Locale sync]", error);
    expect(localeStore.locale).toBe("de");
    expect(useAuthStore().user?.locale).toBe("en");
  });

  it("stops saving once the component is gone", async () => {
    const { wrapper, localeStore } = setup(user());
    wrapper.unmount();

    localeStore.setLocale("de");
    await flushPromises();

    expect(usersApi.updateMyLocale).not.toHaveBeenCalled();
  });
});
