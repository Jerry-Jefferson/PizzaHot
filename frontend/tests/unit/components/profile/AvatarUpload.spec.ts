import { flushPromises, mount, type VueWrapper } from "@vue/test-utils";
import PrimeVue from "primevue/config";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

import AvatarUpload from "@/components/profile/AvatarUpload.vue";
import type { UserSummary } from "@/types/user.types";
import { cropImageToSquare } from "@/utils/image-crop";

vi.mock("@/utils/image-crop", () => ({ cropImageToSquare: vi.fn() }));

vi.stubGlobal(
  "matchMedia",
  vi.fn((query: string) => ({
    matches: false,
    media: query,
    addEventListener: vi.fn(),
    removeEventListener: vi.fn(),
  }))
);

interface UploadProps {
  user?: UserSummary;
  saving?: boolean;
  removing?: boolean;
}

const user = (overrides: Partial<UserSummary> = {}): UserSummary => ({
  name: "Mario",
  surname: "Rossi",
  email: "mario@x.io",
  image: null,
  ...overrides,
});

const photo = (type = "image/png"): File => new File(["x"], "photo.png", { type });

const CROPPED = new File(["y"], "avatar.webp", { type: "image/webp" });

let wrapper: VueWrapper | undefined;

async function setup(props: UploadProps = {}) {
  const mounted: VueWrapper = mount(AvatarUpload, {
    props: {
      visible: true,
      user: user(),
      ...props,
      "onUpdate:visible": (visible: boolean) => mounted.setProps({ visible }),
    },
    attachTo: document.body,
    global: { plugins: [PrimeVue] },
  });
  wrapper = mounted;
  await flushPromises();
  return mounted;
}

const query = (testId: string) => document.querySelector<HTMLElement>(`[data-test='${testId}']`);

function buttonOf(testId: string): HTMLButtonElement {
  const button = document.querySelector<HTMLButtonElement>(`button[data-test='${testId}']`);
  if (!button) {
    throw new Error(`No button for ${testId}`);
  }
  return button;
}

async function choose(file: File): Promise<void> {
  const input = query("avatar-input") as HTMLInputElement;
  Object.defineProperty(input, "files", { value: [file], configurable: true });
  input.dispatchEvent(new Event("change"));
  await flushPromises();
}

async function drop(file: File): Promise<void> {
  const event = new Event("drop", { bubbles: true, cancelable: true });
  Object.defineProperty(event, "dataTransfer", { value: { files: [file] } });
  query("avatar-drop-zone")?.dispatchEvent(event);
  await flushPromises();
}

beforeEach(() => {
  URL.createObjectURL = vi.fn(() => "blob:preview");
  URL.revokeObjectURL = vi.fn();
  vi.mocked(cropImageToSquare).mockReset();
  vi.mocked(cropImageToSquare).mockResolvedValue(CROPPED);
});

afterEach(() => {
  wrapper?.unmount();
  wrapper = undefined;
  document.body.innerHTML = "";
});

describe("AvatarUpload", () => {
  describe("preview", () => {
    it("shows large initials when there is no photo", async () => {
      await setup();

      expect(query("avatar-preview")).toBeNull();
      expect(document.body.textContent).toContain("MR");
    });

    it("shows the stored photo", async () => {
      await setup({ user: user({ image: "/uploads/users/a.webp" }) });

      expect(query("avatar-preview")?.getAttribute("src")).toBe("/uploads/users/a.webp");
    });

    it.each([
      ["the file input", choose],
      ["a drop", drop],
    ])("previews a photo picked through %s", async (_label, pick) => {
      await setup();

      await pick(photo());

      expect(query("avatar-preview")?.getAttribute("src")).toBe("blob:preview");
    });

    it("shows an alert for a file it cannot take", async () => {
      await setup();

      await choose(photo("image/gif"));

      expect(query("avatar-error")?.getAttribute("role")).toBe("alert");
      expect(query("avatar-error")?.textContent.trim()).toBe("Use a JPG, PNG or WebP image.");
      expect(query("avatar-preview")).toBeNull();
    });
  });

  describe("zoom", () => {
    it("is disabled until a photo is picked", async () => {
      await setup();
      const slider = () => query("avatar-zoom")?.querySelector<HTMLInputElement>("input");
      expect(slider()?.disabled).toBe(true);

      await choose(photo());

      expect(slider()?.disabled).toBe(false);
      expect(slider()?.getAttribute("aria-label")).toBe("Zoom profile photo");
    });

    it("shows the zoom as a percentage", async () => {
      await setup();

      expect(query("avatar-zoom-value")?.textContent.trim()).toBe("100%");
    });
  });

  describe("save", () => {
    it("is disabled until a photo is picked", async () => {
      await setup();

      expect(buttonOf("avatar-save").disabled).toBe(true);
    });

    it("emits the cropped file", async () => {
      const mounted = await setup();
      const file = photo();
      await choose(file);

      buttonOf("avatar-save").click();
      await flushPromises();

      expect(cropImageToSquare).toHaveBeenCalledWith(file, 1);
      expect(mounted.emitted("save")?.[0]).toEqual([CROPPED]);
    });

    it("shows an alert and emits nothing when the photo cannot be read", async () => {
      vi.mocked(cropImageToSquare).mockRejectedValue(new Error("decode failed"));
      vi.spyOn(console, "error").mockImplementation(() => undefined);
      const mounted = await setup();
      await choose(photo());

      buttonOf("avatar-save").click();
      await flushPromises();

      expect(mounted.emitted("save")).toBeUndefined();
      expect(query("avatar-error")?.textContent.trim()).toBe(
        "We couldn't read this image. Try another file."
      );
    });
  });

  describe("remove", () => {
    it("is hidden when there is no photo", async () => {
      await setup();

      expect(query("avatar-remove")).toBeNull();
    });

    it("emits remove for a stored photo", async () => {
      const mounted = await setup({ user: user({ image: "/uploads/users/a.webp" }) });

      buttonOf("avatar-remove").click();
      await flushPromises();

      expect(mounted.emitted("remove")).toHaveLength(1);
    });
  });

  describe("while busy", () => {
    it.each([
      ["saving", { saving: true }],
      ["removing", { removing: true }],
    ])("cannot be cancelled while %s", async (_label, props) => {
      await setup({ user: user({ image: "/uploads/users/a.webp" }), ...props });

      expect(buttonOf("avatar-cancel").disabled).toBe(true);
      expect(document.querySelector("[aria-label='Close']")).toBeNull();
    });
  });

  describe("closing", () => {
    it("closes on cancel", async () => {
      const mounted = await setup();

      buttonOf("avatar-cancel").click();
      await flushPromises();

      expect(mounted.emitted("update:visible")?.[0]).toEqual([false]);
    });

    it("starts clean when reopened", async () => {
      const mounted = await setup();
      await choose(photo());

      await mounted.setProps({ visible: false });
      await mounted.setProps({ visible: true });
      await flushPromises();

      expect(query("avatar-preview")).toBeNull();
      expect(buttonOf("avatar-save").disabled).toBe(true);
    });
  });
});
