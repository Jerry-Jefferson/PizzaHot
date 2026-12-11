import { mount } from "@vue/test-utils";
import { describe, expect, it, vi } from "vitest";

import BaseImageFileInput from "@/components/base/BaseImageFileInput.vue";

describe("BaseImageFileInput", () => {
  it("accepts only the allowed image types", () => {
    const wrapper = mount(BaseImageFileInput);

    expect(wrapper.attributes("accept")).toBe("image/jpeg,image/png,image/webp");
  });

  it("opens the file dialog through openPicker", () => {
    const wrapper = mount(BaseImageFileInput);
    const click = vi.spyOn(wrapper.element as HTMLInputElement, "click");

    wrapper.vm.openPicker();

    expect(click).toHaveBeenCalledOnce();
  });

  it("passes the change event on", async () => {
    const wrapper = mount(BaseImageFileInput);

    await wrapper.trigger("change");

    expect(wrapper.emitted("change")).toHaveLength(1);
  });
});
