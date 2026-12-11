import { flushPromises, mount, type VueWrapper } from "@vue/test-utils";
import { createPinia, setActivePinia } from "pinia";
import PrimeVue from "primevue/config";
import ConfirmationService from "primevue/confirmationservice";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { defineComponent, h } from "vue";
import { createMemoryHistory, createRouter } from "vue-router";

import BaseConfirmDialog from "@/components/base/BaseConfirmDialog.vue";
import { routes } from "@/router/routes";
import * as ordersApi from "@/services/api/orders";
import * as usersApi from "@/services/api/users";
import { ApiError } from "@/services/errors";
import { useAuthStore } from "@/stores/auth";
import { registerStoreReset } from "@/stores/helpers/reset-stores";
import type { Locale } from "@/types/locale.types";
import type { Order } from "@/types/order.types";
import type { User } from "@/types/user.types";
import { cropImageToSquare } from "@/utils/image-crop";
import ProfileView from "@/views/ProfileView.vue";

import { createTestI18n } from "../helpers/i18n";

vi.mock("@/services/api/users", () => ({
  updateMe: vi.fn(),
  uploadMyAvatar: vi.fn(),
  removeMyAvatar: vi.fn(),
  changePassword: vi.fn(),
  deleteMe: vi.fn(),
}));
vi.mock("@/utils/image-crop", () => ({ cropImageToSquare: vi.fn() }));
vi.mock("@/services/api/orders", () => ({ listMyOrders: vi.fn() }));
vi.mock("@/services/api/auth", () => ({
  me: vi.fn(),
  signIn: vi.fn(),
  signUp: vi.fn(),
  signOut: vi.fn(),
}));

const { toastAdd } = vi.hoisted(() => ({ toastAdd: vi.fn() }));
vi.mock("primevue/usetoast", () => ({ useToast: () => ({ add: toastAdd }) }));

const USER: User = {
  id: "u1",
  role: "user",
  email: "mario@x.io",
  name: "Mario",
  surname: "Rossi",
  gender: "male",
  image: null,
  isEmailVerified: true,
  locale: "en",
  createdAt: "2024-03-15T10:00:00.000Z",
  updatedAt: "2024-03-15T10:00:00.000Z",
};

const httpError = (status: number, code: string, message = "Failed"): ApiError =>
  new ApiError(message, { status, code });

let wrapper: VueWrapper | undefined;

vi.stubGlobal(
  "matchMedia",
  vi.fn((query: string) => ({
    matches: false,
    media: query,
    addEventListener: vi.fn(),
    removeEventListener: vi.fn(),
  }))
);

async function setup(locale: Locale = "en", path = "/profile") {
  const pinia = createPinia();
  setActivePinia(pinia);
  useAuthStore().user = USER;
  const router = createRouter({ history: createMemoryHistory(), routes });
  await router.push(path);
  const Host = defineComponent({ setup: () => () => [h(ProfileView), h(BaseConfirmDialog)] });
  wrapper = mount(Host, {
    attachTo: document.body,
    global: {
      plugins: [pinia, router, PrimeVue, ConfirmationService, createTestI18n(locale)],
    },
  });
  await flushPromises();
  return { wrapper, router };
}

const forms = (target: VueWrapper) => target.findAll("form");
const fieldError = (target: VueWrapper, id: string) => target.find(`#${id}-message`);

async function fillPassword(target: VueWrapper, values: [string, string, string]) {
  await target.get("#current-password").setValue(values[0]);
  await target.get("#new-password").setValue(values[1]);
  await target.get("#confirm-new-password").setValue(values[2]);
  await forms(target)[1]?.trigger("submit");
  await flushPromises();
}

beforeEach(() => {
  vi.resetAllMocks();
  vi.mocked(ordersApi.listMyOrders).mockResolvedValue({
    data: [{ id: "o1" } as Order],
    page: 1,
    limit: 1,
    total: 7,
    totalPages: 7,
  });
});

afterEach(() => {
  wrapper?.unmount();
  wrapper = undefined;
  document.body.innerHTML = "";
});

describe("ProfileView", () => {
  it("shows the user, prefilled personal info and the read-only email", async () => {
    const { wrapper } = await setup();

    expect(wrapper.get("h1").text()).toBe("My Profile");
    expect(wrapper.text()).toContain("Mario Rossi");
    expect(wrapper.get<HTMLInputElement>("#profile-name").element.value).toBe("Mario");
    expect(wrapper.get<HTMLInputElement>("#profile-surname").element.value).toBe("Rossi");
    expect(wrapper.text()).toContain("Male");
    const email = wrapper.get<HTMLInputElement>("#profile-email");
    expect(email.element.value).toBe("mario@x.io");
    expect(email.attributes()).toHaveProperty("disabled");
    expect(wrapper.text()).toContain("Email cannot be changed");
  });

  it("shows the total orders and the member-since month", async () => {
    const { wrapper } = await setup();

    expect(ordersApi.listMyOrders).toHaveBeenCalledWith({ page: 1, limit: 1 });
    expect(wrapper.get("[data-test='total-orders']").text()).toContain("7");
    expect(wrapper.get("[data-test='member-since']").text()).toContain("Mar 2024");
  });

  describe("personal info", () => {
    it("sends all three fields, with empty values as null", async () => {
      vi.mocked(usersApi.updateMe).mockResolvedValue({ ...USER, surname: null, name: "Luigi" });
      const { wrapper } = await setup();

      await wrapper.get("#profile-name").setValue("  Luigi ");
      await wrapper.get("#profile-surname").setValue("   ");
      await forms(wrapper)[0]?.trigger("submit");
      await flushPromises();

      expect(usersApi.updateMe).toHaveBeenCalledWith({
        name: "Luigi",
        surname: null,
        gender: "male",
      });
      expect(useAuthStore().user?.name).toBe("Luigi");
      expect(toastAdd).toHaveBeenCalledWith(
        expect.objectContaining({ severity: "success", summary: "Profile updated" })
      );
    });

    it("rejects a name longer than 100 characters", async () => {
      const { wrapper } = await setup();

      await wrapper.get("#profile-name").setValue("a".repeat(101));
      await forms(wrapper)[0]?.trigger("submit");
      await flushPromises();

      expect(fieldError(wrapper, "profile-name").text()).toBe(
        "First name must be at most 100 characters"
      );
      expect(usersApi.updateMe).not.toHaveBeenCalled();
    });

    it("maps server field errors onto the fields", async () => {
      vi.mocked(usersApi.updateMe).mockRejectedValue(
        new ApiError("Validation failed", {
          status: 400,
          code: "VALIDATION_FAILED",
          fieldErrors: {
            surname: [{ code: "validation.required", message: "Surname must not be empty" }],
          },
        })
      );
      const { wrapper } = await setup();

      await forms(wrapper)[0]?.trigger("submit");
      await flushPromises();

      expect(fieldError(wrapper, "profile-surname").text()).toBe("This field is required");
    });
  });

  describe("change password", () => {
    it("updates the password, clears the form and toasts", async () => {
      vi.mocked(usersApi.changePassword).mockResolvedValue();
      const { wrapper } = await setup();

      await fillPassword(wrapper, ["OldSecret1!", "NewSecret1!", "NewSecret1!"]);

      expect(usersApi.changePassword).toHaveBeenCalledWith({
        currentPassword: "OldSecret1!",
        newPassword: "NewSecret1!",
      });
      expect(wrapper.get<HTMLInputElement>("#current-password").element.value).toBe("");
      expect(wrapper.get<HTMLInputElement>("#new-password").element.value).toBe("");
      expect(fieldError(wrapper, "current-password").exists()).toBe(false);
      expect(toastAdd).toHaveBeenCalledWith(
        expect.objectContaining({ severity: "success", summary: "Password updated" })
      );
    });

    it("validates strength, difference and confirmation on the client", async () => {
      const { wrapper } = await setup();

      await fillPassword(wrapper, ["short", "short", "other"]);

      expect(fieldError(wrapper, "current-password").exists()).toBe(false);
      expect(fieldError(wrapper, "new-password").text()).toBe(
        "Password must be at least 8 characters"
      );
      expect(fieldError(wrapper, "confirm-new-password").text()).toBe("Passwords do not match");
      expect(usersApi.changePassword).not.toHaveBeenCalled();
    });

    it("accepts a legacy short current password", async () => {
      vi.mocked(usersApi.changePassword).mockResolvedValue();
      const { wrapper } = await setup();

      await fillPassword(wrapper, ["Old1!x", "NewSecret1!", "NewSecret1!"]);

      expect(usersApi.changePassword).toHaveBeenCalledWith({
        currentPassword: "Old1!x",
        newPassword: "NewSecret1!",
      });
    });

    it("rejects a new password without the required character kinds", async () => {
      const { wrapper } = await setup();

      await fillPassword(wrapper, ["OldSecret1!", "aaaaaaaa", "aaaaaaaa"]);

      expect(fieldError(wrapper, "new-password").text()).toBe(
        "Password must contain at least one uppercase letter"
      );
      expect(usersApi.changePassword).not.toHaveBeenCalled();
    });

    it("requires the new password to differ from the current one", async () => {
      const { wrapper } = await setup();

      await fillPassword(wrapper, ["SamePass1!", "SamePass1!", "SamePass1!"]);

      expect(fieldError(wrapper, "new-password").text()).toBe(
        "New password must be different from the current password"
      );
    });

    it("shows a wrong current password on its field and keeps the session", async () => {
      vi.mocked(usersApi.changePassword).mockRejectedValue(
        httpError(401, "USER_INCORRECT_PASSWORD", "Current password is incorrect")
      );
      const { wrapper, router } = await setup();

      await fillPassword(wrapper, ["WrongPass1!", "NewSecret1!", "NewSecret1!"]);

      expect(fieldError(wrapper, "current-password").text()).toBe("Current password is incorrect");
      expect(useAuthStore().user).toEqual(USER);
      expect(router.currentRoute.value.name).toBe("profile");
    });
  });

  describe("delete account", () => {
    async function openConfirm(target: VueWrapper) {
      const trigger = target.findAll("button").find((b) => b.text() === "Delete my account");
      await trigger?.trigger("click");
      await flushPromises();
      return [...document.querySelectorAll<HTMLButtonElement>("[role='alertdialog'] button")];
    }

    it("asks for confirmation before deleting", async () => {
      const { wrapper } = await setup();

      const buttons = await openConfirm(wrapper);

      expect(document.body.textContent).toContain("Delete account?");
      expect(buttons.map((button) => button.textContent.trim())).toEqual([
        "Cancel",
        "Delete account",
      ]);
      expect(usersApi.deleteMe).not.toHaveBeenCalled();
    });

    it("deletes the account, signs out, resets the stores and goes to sign-in", async () => {
      vi.mocked(usersApi.deleteMe).mockResolvedValue();
      const { wrapper, router } = await setup();
      const resetStore = vi.fn<() => void>();
      registerStoreReset("test-store", resetStore);

      const buttons = await openConfirm(wrapper);
      buttons[1]?.click();
      await flushPromises();

      expect(usersApi.deleteMe).toHaveBeenCalledOnce();
      expect(useAuthStore().user).toBeNull();
      await vi.waitFor(() => {
        expect(router.currentRoute.value.name).toBe("sign-in");
      });
      await flushPromises();
      expect(resetStore).toHaveBeenCalledOnce();
      expect(toastAdd).toHaveBeenCalledWith(
        expect.objectContaining({ severity: "success", summary: "Account deleted" })
      );
    });

    it("keeps the user signed in when deletion fails", async () => {
      vi.mocked(usersApi.deleteMe).mockRejectedValue(httpError(500, "INTERNAL_ERROR", "Boom"));
      const { wrapper, router } = await setup();

      const buttons = await openConfirm(wrapper);
      buttons[1]?.click();
      await flushPromises();

      expect(useAuthStore().user).toEqual(USER);
      expect(router.currentRoute.value.name).toBe("profile");
      expect(toastAdd).toHaveBeenCalledWith(
        expect.objectContaining({
          severity: "error",
          detail: "Something went wrong on our side. Please try again.",
        })
      );
    });
  });

  describe("profile photo", () => {
    const CROPPED = new File(["y"], "avatar.webp", { type: "image/webp" });
    const dialog = () => document.querySelector("[data-test='avatar-drop-zone']");

    async function chooseAndSave(): Promise<void> {
      const input = document.querySelector<HTMLInputElement>("[data-test='avatar-input']");
      if (!input) {
        throw new Error("The avatar dialog is not open");
      }
      Object.defineProperty(input, "files", {
        value: [new File(["x"], "me.png", { type: "image/png" })],
      });
      input.dispatchEvent(new Event("change"));
      await flushPromises();
      document.querySelector<HTMLButtonElement>("[data-test='avatar-save']")?.click();
      await flushPromises();
    }

    beforeEach(() => {
      URL.createObjectURL = vi.fn(() => "blob:preview");
      URL.revokeObjectURL = vi.fn();
      vi.mocked(cropImageToSquare).mockResolvedValue(CROPPED);
    });

    it.each(["avatar-edit", "change-photo"])("opens the uploader from %s", async (testId) => {
      const { wrapper } = await setup();

      await wrapper.get(`[data-test='${testId}']`).trigger("click");
      await flushPromises();

      expect(dialog()).not.toBeNull();
      expect(document.body.textContent).toContain("Update profile photo");
    });

    it("uploads the cropped photo and shows it on the page", async () => {
      vi.mocked(usersApi.uploadMyAvatar).mockResolvedValue({
        ...USER,
        image: "/uploads/users/new.webp",
      });
      const { wrapper } = await setup();
      await wrapper.get("[data-test='change-photo']").trigger("click");
      await flushPromises();

      await chooseAndSave();

      expect(usersApi.uploadMyAvatar).toHaveBeenCalledWith(CROPPED);
      expect(wrapper.get("[data-test='avatar-edit'] img").attributes("src")).toBe(
        "/uploads/users/new.webp"
      );
      expect(toastAdd).toHaveBeenCalledWith(
        expect.objectContaining({ severity: "success", summary: "Profile photo updated" })
      );
    });
  });

  describe("in German", () => {
    it("translates the headings, the gender and the email hint", async () => {
      const { wrapper } = await setup("de");

      expect(wrapper.get("h1").text()).toBe("Mein Profil");
      expect(wrapper.text()).toContain("Persönliche Daten");
      expect(wrapper.text()).toContain("Passwort ändern");
      expect(wrapper.text()).toContain("Männlich");
    });
  });
});
