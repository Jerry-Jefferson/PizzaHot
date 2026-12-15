import { flushPromises, mount } from "@vue/test-utils";
import { createPinia, setActivePinia } from "pinia";
import { beforeEach, describe, expect, it, vi } from "vitest";
import { defineComponent } from "vue";
import { createMemoryHistory, createRouter, type Router } from "vue-router";

import { useAvatarSettings } from "@/composables/profile/useAvatarSettings";
import { routes } from "@/router/routes";
import * as usersApi from "@/services/api/users";
import { ApiError } from "@/services/errors";
import { useAuthStore } from "@/stores/auth";
import type { User } from "@/types/user.types";

vi.mock("@/services/api/users", () => ({
  uploadMyAvatar: vi.fn(),
  removeMyAvatar: vi.fn(),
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
  image: "/uploads/users/old.webp",
  isEmailVerified: true,
  locale: "en",
  createdAt: "2024-03-15T10:00:00.000Z",
  updatedAt: "2024-03-15T10:00:00.000Z",
};

const AVATAR = new File(["x"], "avatar.webp", { type: "image/webp" });

const deferred = <T>() => {
  let resolve!: (value: T) => void;
  const promise = new Promise<T>((settle) => {
    resolve = settle;
  });
  return { promise, resolve };
};

async function setup(path = "/profile"): Promise<{
  settings: ReturnType<typeof useAvatarSettings>;
  router: Router;
}> {
  const pinia = createPinia();
  setActivePinia(pinia);
  useAuthStore().user = USER;
  const router = createRouter({ history: createMemoryHistory(), routes });
  await router.push(path);
  let settings!: ReturnType<typeof useAvatarSettings>;
  mount(
    defineComponent({
      setup: () => {
        settings = useAvatarSettings();
        return () => null;
      },
    }),
    { global: { plugins: [pinia, router] } }
  );
  await flushPromises();
  return { settings, router };
}

beforeEach(() => {
  vi.resetAllMocks();
});

describe("useAvatarSettings", () => {
  describe("openAvatarDialog", () => {
    it("opens the dialog", async () => {
      const { settings } = await setup();

      settings.openAvatarDialog();

      expect(settings.isAvatarDialogOpen.value).toBe(true);
    });
  });

  describe("saveAvatar", () => {
    it("uploads the file, closes the dialog and toasts", async () => {
      vi.mocked(usersApi.uploadMyAvatar).mockResolvedValue({
        ...USER,
        image: "/uploads/users/new.webp",
      });
      const { settings } = await setup();
      settings.openAvatarDialog();

      await settings.saveAvatar(AVATAR);

      expect(usersApi.uploadMyAvatar).toHaveBeenCalledWith(AVATAR);
      expect(useAuthStore().user?.image).toBe("/uploads/users/new.webp");
      expect(settings.isAvatarDialogOpen.value).toBe(false);
      expect(toastAdd).toHaveBeenCalledWith(
        expect.objectContaining({ severity: "success", summary: "Profile photo updated" })
      );
    });

    it("keeps the dialog open and shows the error when the upload fails", async () => {
      vi.mocked(usersApi.uploadMyAvatar).mockRejectedValue(
        new ApiError("Too big", { status: 413, code: "PAYLOAD_TOO_LARGE" })
      );
      const { settings } = await setup();
      settings.openAvatarDialog();

      await settings.saveAvatar(AVATAR);

      expect(settings.isAvatarDialogOpen.value).toBe(true);
      expect(toastAdd).toHaveBeenCalledWith(
        expect.objectContaining({ severity: "error", summary: "Couldn't update your photo" })
      );
    });

    it("ignores a second save while the first is running", async () => {
      const upload = deferred<User>();
      vi.mocked(usersApi.uploadMyAvatar).mockReturnValue(upload.promise);
      const { settings } = await setup();
      const first = settings.saveAvatar(AVATAR);

      await settings.saveAvatar(AVATAR);

      expect(settings.isSavingAvatar()).toBe(true);
      expect(usersApi.uploadMyAvatar).toHaveBeenCalledOnce();
      upload.resolve(USER);
      await first;
    });
  });

  describe("removeAvatar", () => {
    it("removes the photo, closes the dialog and toasts", async () => {
      vi.mocked(usersApi.removeMyAvatar).mockResolvedValue({ ...USER, image: null });
      const { settings } = await setup();
      settings.openAvatarDialog();

      await settings.removeAvatar();

      expect(useAuthStore().user?.image).toBeNull();
      expect(settings.isAvatarDialogOpen.value).toBe(false);
      expect(toastAdd).toHaveBeenCalledWith(
        expect.objectContaining({ severity: "success", summary: "Profile photo removed" })
      );
    });

    it("keeps the dialog open and shows the error when removing fails", async () => {
      vi.mocked(usersApi.removeMyAvatar).mockRejectedValue(
        new ApiError("Down", { status: 500, code: "INTERNAL_ERROR" })
      );
      const { settings } = await setup();
      settings.openAvatarDialog();

      await settings.removeAvatar();

      expect(settings.isAvatarDialogOpen.value).toBe(true);
      expect(toastAdd).toHaveBeenCalledWith(
        expect.objectContaining({ severity: "error", summary: "Couldn't remove your photo" })
      );
    });

    it("ignores a remove while a save is running", async () => {
      const upload = deferred<User>();
      vi.mocked(usersApi.uploadMyAvatar).mockReturnValue(upload.promise);
      const { settings } = await setup();
      const saving = settings.saveAvatar(AVATAR);

      await settings.removeAvatar();

      expect(usersApi.removeMyAvatar).not.toHaveBeenCalled();
      upload.resolve(USER);
      await saving;
    });
  });
});
