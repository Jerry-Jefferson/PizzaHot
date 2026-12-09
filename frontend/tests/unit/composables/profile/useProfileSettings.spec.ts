import { flushPromises, mount } from "@vue/test-utils";
import { createPinia, setActivePinia } from "pinia";
import { beforeEach, describe, expect, it, vi } from "vitest";
import { defineComponent } from "vue";

import { useProfileSettings } from "@/composables/profile/useProfileSettings";
import * as usersApi from "@/services/api/users";
import { ApiError } from "@/services/errors";
import { useAuthStore } from "@/stores/auth";
import type { User } from "@/types/user.types";

vi.mock("@/services/api/users", () => ({
  updateMe: vi.fn(),
  changePassword: vi.fn(),
  deleteMe: vi.fn(),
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

const deferred = <T>() => {
  let resolve!: (value: T) => void;
  const promise = new Promise<T>((settle) => {
    resolve = settle;
  });
  return { promise, resolve };
};

async function setup() {
  const pinia = createPinia();
  setActivePinia(pinia);
  useAuthStore().user = USER;
  let result!: ReturnType<typeof useProfileSettings>;
  mount(
    defineComponent({
      setup: () => {
        result = useProfileSettings();
        return () => null;
      },
    }),
    { global: { plugins: [pinia] } }
  );
  await flushPromises();
  return result;
}

function fillPassword(settings: ReturnType<typeof useProfileSettings>): void {
  Object.assign(settings.passwordForm.form, {
    currentPassword: "OldSecret1!",
    newPassword: "NewSecret1!",
    confirmPassword: "NewSecret1!",
  });
}

beforeEach(() => {
  vi.resetAllMocks();
});

describe("useProfileSettings", () => {
  describe("savePersonalInfo", () => {
    it("saves the profile, stores the user and toasts", async () => {
      vi.mocked(usersApi.updateMe).mockResolvedValue({ ...USER, name: "Luigi" });
      const settings = await setup();
      settings.personalInfo.form.name = "Luigi";

      await settings.savePersonalInfo();

      expect(usersApi.updateMe).toHaveBeenCalledWith(expect.objectContaining({ name: "Luigi" }));
      expect(useAuthStore().user?.name).toBe("Luigi");
      expect(toastAdd).toHaveBeenCalledWith(
        expect.objectContaining({ severity: "success", summary: "Profile updated" })
      );
    });

    it("does not send an invalid form", async () => {
      const settings = await setup();
      settings.personalInfo.form.name = "x".repeat(101);

      await settings.savePersonalInfo();

      expect(usersApi.updateMe).not.toHaveBeenCalled();
    });

    it("maps server field errors without a success toast", async () => {
      vi.mocked(usersApi.updateMe).mockRejectedValue(
        new ApiError("Validation failed", {
          status: 400,
          code: "VALIDATION_FAILED",
          fieldErrors: {
            surname: [{ code: "validation.required", message: "Surname must not be empty" }],
          },
        })
      );
      const settings = await setup();

      await settings.savePersonalInfo();

      expect(settings.personalInfo.errors.value.surname).toBe("This field is required");
      expect(toastAdd).not.toHaveBeenCalled();
    });

    it("ignores a second save while the first is running", async () => {
      const saving = deferred<User>();
      vi.mocked(usersApi.updateMe).mockReturnValue(saving.promise);
      const settings = await setup();
      const first = settings.savePersonalInfo();
      await vi.waitFor(() => {
        expect(settings.isSavingPersonalInfo()).toBe(true);
      });

      await settings.savePersonalInfo();

      expect(usersApi.updateMe).toHaveBeenCalledTimes(1);
      saving.resolve(USER);
      await first;
      expect(settings.isSavingPersonalInfo()).toBe(false);
    });
  });

  describe("updatePassword", () => {
    it("changes the password, clears the form and toasts", async () => {
      vi.mocked(usersApi.changePassword).mockResolvedValue();
      const settings = await setup();
      fillPassword(settings);

      await settings.updatePassword();

      expect(usersApi.changePassword).toHaveBeenCalledWith({
        currentPassword: "OldSecret1!",
        newPassword: "NewSecret1!",
      });
      expect(settings.passwordForm.form.currentPassword).toBe("");
      expect(toastAdd).toHaveBeenCalledWith(
        expect.objectContaining({ severity: "success", summary: "Password updated" })
      );
    });

    it("does not send an invalid form", async () => {
      const settings = await setup();

      await settings.updatePassword();

      expect(usersApi.changePassword).not.toHaveBeenCalled();
    });

    it("keeps the form and shows a wrong current password on its field", async () => {
      vi.mocked(usersApi.changePassword).mockRejectedValue(
        new ApiError("Current password is incorrect", {
          status: 401,
          code: "USER_INCORRECT_PASSWORD",
        })
      );
      const settings = await setup();
      fillPassword(settings);

      await settings.updatePassword();

      expect(settings.passwordForm.errors.value.currentPassword).toBe(
        "Current password is incorrect"
      );
      expect(settings.passwordForm.form.currentPassword).toBe("OldSecret1!");
      expect(toastAdd).not.toHaveBeenCalled();
    });
  });
});
