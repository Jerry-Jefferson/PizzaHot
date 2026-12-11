import { mount, type VueWrapper } from "@vue/test-utils";
import { describe, expect, it } from "vitest";

import BaseImageDropZone from "@/components/base/BaseImageDropZone.vue";

function setup(dragging = false) {
  const wrapper: VueWrapper = mount(BaseImageDropZone, {
    props: {
      dragging,
      "onUpdate:dragging": (value: boolean) => wrapper.setProps({ dragging: value }),
    },
    slots: { default: "<p data-test='content'>Drop here</p>" },
  });
  return wrapper;
}

describe("BaseImageDropZone", () => {
  it("renders its slot content", () => {
    const wrapper = setup();

    expect(wrapper.get("[data-test='content']").text()).toBe("Drop here");
  });

  it.each(["dragenter", "dragover"])("starts the drag highlight on %s", async (eventName) => {
    const wrapper = setup();

    await wrapper.trigger(eventName);

    expect(wrapper.emitted("update:dragging")?.[0]).toEqual([true]);
    expect(wrapper.classes()).toContain("border-primary");
  });

  it("ends the drag highlight on dragleave", async () => {
    const wrapper = setup(true);

    await wrapper.trigger("dragleave");

    expect(wrapper.emitted("update:dragging")?.[0]).toEqual([false]);
    expect(wrapper.classes()).toContain("border-border");
  });

  it("passes a drop on to the host", async () => {
    const wrapper = setup(true);
    const file = new File(["x"], "photo.png", { type: "image/png" });

    await wrapper.trigger("drop", { dataTransfer: { files: [file] } });

    const [event] = wrapper.emitted<[DragEvent]>("drop")?.[0] ?? [];
    expect(event?.dataTransfer?.files[0]).toBe(file);
  });
});
