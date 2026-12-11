import { mount } from "@vue/test-utils";
import { describe, expect, it } from "vitest";

import AvatarEditable from "@/components/profile/AvatarEditable.vue";
import type { UserSummary } from "@/types/user.types";

const user = (overrides: Partial<UserSummary> = {}): UserSummary => ({
  name: "Mario",
  surname: "Rossi",
  email: "mario@x.io",
  image: null,
  ...overrides,
});

describe("AvatarEditable", () => {
  it("is a button named for editing the profile photo", () => {
    const wrapper = mount(AvatarEditable, { props: { user: user() } });

    const button = wrapper.get("button");
    expect(button.attributes("type")).toBe("button");
    expect(button.attributes("aria-label")).toBe("Upload or change profile photo");
  });

  it("shows the initials when there is no photo", () => {
    const wrapper = mount(AvatarEditable, { props: { user: user() } });

    expect(wrapper.text()).toContain("MR");
    expect(wrapper.find("img").exists()).toBe(false);
  });

  it("shows the stored photo", () => {
    const wrapper = mount(AvatarEditable, {
      props: { user: user({ image: "/uploads/users/a.webp" }) },
    });

    expect(wrapper.get("img").attributes("src")).toBe("/uploads/users/a.webp");
  });

  it("emits edit when clicked", async () => {
    const wrapper = mount(AvatarEditable, { props: { user: user() } });

    await wrapper.get("button").trigger("click");

    expect(wrapper.emitted("edit")).toHaveLength(1);
  });

  it("is disabled when asked to", () => {
    const wrapper = mount(AvatarEditable, { props: { user: user(), disabled: true } });

    expect(wrapper.get("button").attributes("disabled")).toBeDefined();
  });
});
