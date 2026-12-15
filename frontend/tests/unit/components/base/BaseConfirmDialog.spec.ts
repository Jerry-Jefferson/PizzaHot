import { flushPromises, mount } from "@vue/test-utils";
import PrimeVue from "primevue/config";
import ConfirmationService from "primevue/confirmationservice";
import Dialog from "primevue/dialog";
import ToastService from "primevue/toastservice";
import { afterEach, describe, expect, it, vi } from "vitest";
import { defineComponent, h } from "vue";

import BaseConfirmDialog from "@/components/base/BaseConfirmDialog.vue";
import BaseToast from "@/components/base/BaseToast.vue";
import { type ConfirmDangerOptions, useConfirmDanger } from "@/composables/common/useConfirmDanger";

let unmountCallbacks: (() => void)[] = [];
let isOpen: () => boolean = () => false;

const DEFAULT_OPTIONS: ConfirmDangerOptions = {
  title: "Delete account?",
  message: "This cannot be undone.",
  confirmLabel: "Delete account",
  onConfirm: () => undefined,
};

const MOUNT_OPTIONS = {
  attachTo: document.body,
  global: {
    plugins: [PrimeVue, ConfirmationService, ToastService],
    stubs: { transition: false },
  },
};

function trackUnmount(wrapper: { unmount: () => void }): () => void {
  const unmount = () => {
    wrapper.unmount();
    unmountCallbacks = unmountCallbacks.filter((callback) => callback !== unmount);
  };
  unmountCallbacks.push(unmount);
  return unmount;
}

function setup() {
  let confirmDanger: (options: ConfirmDangerOptions) => void = () => undefined;
  const Host = defineComponent({
    setup() {
      confirmDanger = useConfirmDanger();
      return () => h("div");
    },
  });
  const dialogWrapper = mount(BaseConfirmDialog, MOUNT_OPTIONS);
  trackUnmount(dialogWrapper);
  trackUnmount(mount(BaseToast, MOUNT_OPTIONS));
  const unmountHostWrapper = trackUnmount(mount(Host, MOUNT_OPTIONS));
  isOpen = () => dialogWrapper.findComponent(Dialog).props("visible") === true;

  async function open(options: Partial<ConfirmDangerOptions> = {}): Promise<void> {
    confirmDanger({ ...DEFAULT_OPTIONS, ...options });
    await flushPromises();
  }

  async function unmountHost(): Promise<void> {
    unmountHostWrapper();
    await flushPromises();
  }

  return { open, unmountHost };
}

function deferred(): { promise: Promise<void>; resolve: () => void } {
  let resolve: () => void = () => undefined;
  const promise = new Promise<void>((settle) => {
    resolve = settle;
  });
  return { promise, resolve };
}

async function pressEscape(): Promise<void> {
  document.dispatchEvent(new KeyboardEvent("keydown", { code: "Escape" }));
  await flushPromises();
}

const dialog = () => document.body.querySelector("[role='alertdialog']");
const buttonByText = (text: string) =>
  Array.from(document.body.querySelectorAll<HTMLButtonElement>("button")).find(
    (button) => button.textContent.trim() === text
  );

afterEach(() => {
  unmountCallbacks.forEach((unmount) => {
    unmount();
  });
  document.body.innerHTML = "";
});

describe("BaseConfirmDialog with useConfirmDanger", () => {
  it("shows the title, message and labels", async () => {
    const { open } = setup();
    await open();

    expect(dialog()?.textContent).toContain("Delete account?");
    expect(dialog()?.textContent).toContain("This cannot be undone.");
    expect(buttonByText("Delete account")).toBeDefined();
    expect(buttonByText("Cancel")).toBeDefined();
  });

  it("stays open while the action runs and closes once it succeeds", async () => {
    const action = deferred();
    const onConfirm = vi.fn(() => action.promise);
    const { open } = setup();
    await open({ onConfirm });

    buttonByText("Delete account")?.click();
    await flushPromises();

    expect(onConfirm).toHaveBeenCalledOnce();
    expect(isOpen()).toBe(true);
    expect(buttonByText("Cancel")?.disabled).toBe(true);

    action.resolve();
    await flushPromises();

    expect(isOpen()).toBe(false);
  });

  it("stays open and shows an error toast when the action fails", async () => {
    const { open } = setup();
    await open({ onConfirm: vi.fn().mockRejectedValue(new Error("Account is locked")) });

    buttonByText("Delete account")?.click();
    await flushPromises();

    expect(isOpen()).toBe(true);
    expect(buttonByText("Cancel")?.disabled).toBe(false);
    expect(document.body.querySelector("[data-severity='error']")?.textContent).toContain(
      "Account is locked"
    );
  });

  it("titles the error toast with the error summary when one is given", async () => {
    const { open } = setup();
    await open({
      errorSummary: "Couldn't delete your account",
      onConfirm: vi.fn().mockRejectedValue(new Error("Account is locked")),
    });

    buttonByText("Delete account")?.click();
    await flushPromises();

    expect(document.body.querySelector("[data-severity='error']")?.textContent).toContain(
      "Couldn't delete your account"
    );
  });

  it("closes on cancel without running the action", async () => {
    const onConfirm = vi.fn();
    const { open } = setup();
    await open({ onConfirm });

    buttonByText("Cancel")?.click();
    await flushPromises();

    expect(onConfirm).not.toHaveBeenCalled();
    expect(isOpen()).toBe(false);
  });

  it("reports a cancel through onCancel", async () => {
    const onConfirm = vi.fn();
    const onCancel = vi.fn();
    const { open } = setup();
    await open({ onConfirm, onCancel });

    buttonByText("Cancel")?.click();
    await flushPromises();

    expect(onCancel).toHaveBeenCalledOnce();
    expect(onConfirm).not.toHaveBeenCalled();
  });

  it("closes on Escape and reports a cancel when no action is running", async () => {
    const onCancel = vi.fn();
    const { open } = setup();
    await open({ onCancel });

    await pressEscape();

    expect(onCancel).toHaveBeenCalledOnce();
    expect(isOpen()).toBe(false);
  });

  it("ignores Escape while the action runs", async () => {
    const action = deferred();
    const onCancel = vi.fn();
    const { open } = setup();
    await open({ onConfirm: () => action.promise, onCancel });
    buttonByText("Delete account")?.click();
    await flushPromises();

    await pressEscape();

    expect(isOpen()).toBe(true);
    expect(onCancel).not.toHaveBeenCalled();

    action.resolve();
    await flushPromises();

    expect(isOpen()).toBe(false);
    expect(onCancel).not.toHaveBeenCalled();
  });

  it("does not close a newer confirmation when an earlier action finishes", async () => {
    const firstAction = deferred();
    const { open } = setup();
    await open({ onConfirm: () => firstAction.promise });
    buttonByText("Delete account")?.click();
    await flushPromises();

    await open({ title: "Clear cart?", confirmLabel: "Clear cart" });
    firstAction.resolve();
    await flushPromises();

    expect(isOpen()).toBe(true);
    expect(dialog()?.textContent).toContain("Clear cart?");
    expect(buttonByText("Clear cart")?.disabled).toBe(false);
    expect(buttonByText("Cancel")?.disabled).toBe(false);
  });

  it("cancels a pending confirmation when a new one replaces it", async () => {
    const firstOnCancel = vi.fn();
    const secondOnCancel = vi.fn();
    const { open } = setup();
    await open({ onCancel: firstOnCancel });

    await open({ title: "Clear cart?", onCancel: secondOnCancel });

    expect(firstOnCancel).toHaveBeenCalledOnce();
    expect(secondOnCancel).not.toHaveBeenCalled();
    expect(isOpen()).toBe(true);
    expect(dialog()?.textContent).toContain("Clear cart?");
  });

  it("closes and cancels its confirmation when the caller unmounts", async () => {
    const onConfirm = vi.fn();
    const onCancel = vi.fn();
    const { open, unmountHost } = setup();
    await open({ onConfirm, onCancel });

    await unmountHost();

    expect(isOpen()).toBe(false);
    expect(onCancel).toHaveBeenCalledOnce();
    expect(onConfirm).not.toHaveBeenCalled();
  });

  it("lets a running action finish when the caller unmounts", async () => {
    const action = deferred();
    const onCancel = vi.fn();
    const { open, unmountHost } = setup();
    await open({ onConfirm: () => action.promise, onCancel });
    buttonByText("Delete account")?.click();
    await flushPromises();

    await unmountHost();

    expect(isOpen()).toBe(true);
    expect(onCancel).not.toHaveBeenCalled();

    action.resolve();
    await flushPromises();

    expect(isOpen()).toBe(false);
  });
});
