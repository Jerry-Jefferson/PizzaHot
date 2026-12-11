import { mount } from "@vue/test-utils";
import PrimeVue from "primevue/config";
import { describe, expect, it } from "vitest";

import ProfileHeaderCard from "@/components/profile/ProfileHeaderCard.vue";
import type { UserSummary } from "@/types/user.types";

const user = (overrides: Partial<UserSummary> = {}): UserSummary => ({
  name: "Mario",
  surname: "Rossi",
  email: "mario@x.io",
  image: null,
  ...overrides,
});

function setup(props: Partial<UserSummary> = {}) {
  return mount(ProfileHeaderCard, {
    props: { user: user(props) },
    global: { plugins: [PrimeVue] },
  });
}

describe("ProfileHeaderCard", () => {
  it("shows the full name and email", () => {
    const wrapper = setup();

    expect(wrapper.get("h2").text()).toBe("Mario Rossi");
    expect(wrapper.text()).toContain("mario@x.io");
  });

  it("falls back to a generic name when the user has none", () => {
    const wrapper = setup({ name: null, surname: null });

    expect(wrapper.get("h2").text()).toBe("Your profile");
  });

  it.each(["avatar-edit", "change-photo"])("emits editAvatar from %s", async (testId) => {
    const wrapper = setup();

    await wrapper.get(`[data-test='${testId}']`).trigger("click");

    expect(wrapper.emitted("editAvatar")).toHaveLength(1);
  });

  it("labels the button Change photo", () => {
    const wrapper = setup();

    expect(wrapper.get("[data-test='change-photo']").text()).toBe("Change photo");
  });
});
