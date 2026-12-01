import { createPinia, setActivePinia } from "pinia";
import { beforeEach, describe, expect, it, type Mock, vi } from "vitest";

import * as authApi from "@/services/api/auth";
import * as usersApi from "@/services/api/users";
import { ApiError } from "@/services/errors";
import { useAuthStore } from "@/stores/auth";
import { registerStoreReset } from "@/stores/reset-stores";
import type { User } from "@/types/user.types";

vi.mock("@/services/api/auth", () => ({
  me: vi.fn(),
  signIn: vi.fn(),
  signUp: vi.fn(),
  signOut: vi.fn(),
}));
vi.mock("@/services/api/users", () => ({
  updateMe: vi.fn(),
  changePassword: vi.fn(),
  deleteMe: vi.fn(),
}));

const user = (overrides: Partial<User> = {}): User => ({
  id: "u1",
  role: "user",
  email: "mario@x.io",
  name: "Mario",
  surname: "Rossi",
  gender: null,
  image: null,
  isEmailVerified: true,
  createdAt: "2026-01-01T00:00:00.000Z",
  updatedAt: "2026-01-01T00:00:00.000Z",
  ...overrides,
});

const httpError = (status: number): ApiError => new ApiError("Failed", { status });

const CREDENTIALS = { email: "mario@x.io", password: "Secret1!" };

function registeredStoreReset(): Mock<() => void> {
  const resetStore = vi.fn<() => void>();
  registerStoreReset("test-store", resetStore);
  return resetStore;
}

beforeEach(() => {
  setActivePinia(createPinia());
  vi.resetAllMocks();
  vi.restoreAllMocks();
});

describe("auth store", () => {
  it("starts signed out and idle", () => {
    const auth = useAuthStore();

    expect(auth.user).toBeNull();
    expect(auth.status).toBe("idle");
    expect(auth.isAuthenticated).toBe(false);
    expect(auth.isAdmin).toBe(false);
    expect(auth.isEmailVerified).toBe(false);
    expect(auth.initials).toBe("");
    expect(auth.displayName).toBe("");
  });

  describe("restoreSession", () => {
    it("stores the user from /auth/me", async () => {
      vi.mocked(authApi.me).mockResolvedValue(user());
      const auth = useAuthStore();

      const pending = auth.restoreSession();
      expect(auth.status).toBe("loading");
      await pending;

      expect(auth.user).toEqual(user());
      expect(auth.status).toBe("ready");
      expect(auth.isAuthenticated).toBe(true);
    });

    it("treats a 401 as a guest session", async () => {
      vi.mocked(authApi.me).mockRejectedValue(httpError(401));
      const auth = useAuthStore();
      auth.setUser(user());

      await auth.restoreSession();

      expect(auth.user).toBeNull();
      expect(auth.status).toBe("ready");
    });

    it("resets the stores when the previous user's session has expired", async () => {
      vi.mocked(authApi.me).mockRejectedValue(httpError(401));
      const auth = useAuthStore();
      auth.setUser(user());
      const resetStore = registeredStoreReset();

      await auth.restoreSession();

      expect(resetStore).toHaveBeenCalledOnce();
    });

    it("keeps the current user and re-throws other errors", async () => {
      const error = httpError(500);
      vi.mocked(authApi.me).mockRejectedValue(error);
      const auth = useAuthStore();
      auth.setUser(user());

      await expect(auth.restoreSession()).rejects.toBe(error);
      expect(auth.user).toEqual(user());
      expect(auth.status).toBe("ready");
    });
  });

  describe("ensureSession", () => {
    it("requests /auth/me only once", async () => {
      vi.mocked(authApi.me).mockResolvedValue(user());
      const auth = useAuthStore();

      await Promise.all([auth.ensureSession(), auth.ensureSession()]);
      await auth.ensureSession();

      expect(authApi.me).toHaveBeenCalledTimes(1);
      expect(auth.user).toEqual(user());
    });

    it("resolves as a guest when the server fails", async () => {
      const consoleError = vi.spyOn(console, "error").mockImplementation(() => undefined);
      vi.mocked(authApi.me).mockRejectedValue(httpError(500));
      const auth = useAuthStore();

      await expect(auth.ensureSession()).resolves.toBeUndefined();

      expect(auth.user).toBeNull();
      expect(auth.status).toBe("ready");
      expect(consoleError).toHaveBeenCalled();
    });
  });

  it("stores the user after sign-in", async () => {
    vi.mocked(authApi.signIn).mockResolvedValue({ accessToken: "t", user: user() });
    const auth = useAuthStore();

    await expect(auth.signIn(CREDENTIALS)).resolves.toEqual(user());
    expect(authApi.signIn).toHaveBeenCalledWith(CREDENTIALS);
    expect(auth.user).toEqual(user());
  });

  it("stays signed out and re-throws when sign-in fails", async () => {
    const error = httpError(401);
    vi.mocked(authApi.signIn).mockRejectedValue(error);
    const auth = useAuthStore();

    await expect(auth.signIn(CREDENTIALS)).rejects.toBe(error);
    expect(auth.user).toBeNull();
  });

  it("stores the user after sign-up", async () => {
    vi.mocked(authApi.signUp).mockResolvedValue({ accessToken: "t", user: user() });
    const auth = useAuthStore();
    const payload = { ...CREDENTIALS, confirmPassword: CREDENTIALS.password };

    await expect(auth.signUp(payload)).resolves.toEqual(user());
    expect(authApi.signUp).toHaveBeenCalledWith(payload);
    expect(auth.user).toEqual(user());
  });

  describe("store reset scoping", () => {
    it("resets the stores when a different user signs in", async () => {
      vi.mocked(authApi.signIn).mockResolvedValue({
        accessToken: "t",
        user: user({ id: "u2" }),
      });
      const auth = useAuthStore();
      auth.setUser(user());
      const resetStore = registeredStoreReset();

      await auth.signIn(CREDENTIALS);

      expect(resetStore).toHaveBeenCalledOnce();
    });

    it("keeps the stores when the same user is refreshed", () => {
      const auth = useAuthStore();
      auth.setUser(user());
      const resetStore = registeredStoreReset();

      auth.setUser(user({ isEmailVerified: false }));

      expect(resetStore).not.toHaveBeenCalled();
    });

    it("keeps the stores when a guest signs in", async () => {
      vi.mocked(authApi.signIn).mockResolvedValue({ accessToken: "t", user: user() });
      const auth = useAuthStore();
      const resetStore = registeredStoreReset();

      await auth.signIn(CREDENTIALS);

      expect(resetStore).not.toHaveBeenCalled();
    });
  });

  describe("signOut", () => {
    it("clears the user and resets the stores", async () => {
      vi.mocked(authApi.signOut).mockResolvedValue();
      const resetStore = registeredStoreReset();
      const auth = useAuthStore();
      auth.setUser(user());

      await auth.signOut();

      expect(auth.user).toBeNull();
      expect(resetStore).toHaveBeenCalledOnce();
    });

    it("still clears local state when the request fails", async () => {
      const error = httpError(500);
      vi.mocked(authApi.signOut).mockRejectedValue(error);
      const resetStore = registeredStoreReset();
      const auth = useAuthStore();
      auth.setUser(user());

      await expect(auth.signOut()).rejects.toBe(error);
      expect(auth.user).toBeNull();
      expect(resetStore).toHaveBeenCalledOnce();
    });
  });

  it.each([
    ["user", false],
    ["admin", true],
  ] as const)("isAdmin for the %s role is %s", (role, expected) => {
    const auth = useAuthStore();
    auth.setUser(user({ role }));

    expect(auth.isAdmin).toBe(expected);
  });

  it("reflects an unverified email", () => {
    const auth = useAuthStore();
    auth.setUser(user({ isEmailVerified: false }));

    expect(auth.isEmailVerified).toBe(false);
  });

  it.each([
    [{ name: "Mario", surname: "Rossi" }, "MR", "Mario Rossi"],
    [{ name: " Mario ", surname: null }, "M", "Mario"],
    [{ name: null, surname: null }, "M", "mario@x.io"],
  ])("derives initials and display name from %o", (names, initials, displayName) => {
    const auth = useAuthStore();
    auth.setUser(user(names));

    expect(auth.initials).toBe(initials);
    expect(auth.displayName).toBe(displayName);
  });

  describe("updateProfile", () => {
    it("sends the payload and stores the updated user", async () => {
      const updatedUser = user({ name: "Luigi", surname: null });
      vi.mocked(usersApi.updateMe).mockResolvedValue(updatedUser);
      const auth = useAuthStore();
      auth.setUser(user());

      const result = await auth.updateProfile({ name: "Luigi", surname: null, gender: null });

      expect(usersApi.updateMe).toHaveBeenCalledWith({
        name: "Luigi",
        surname: null,
        gender: null,
      });
      expect(result).toEqual(updatedUser);
      expect(auth.user).toEqual(updatedUser);
    });

    it("keeps the current user and re-throws when the update fails", async () => {
      const error = httpError(400);
      vi.mocked(usersApi.updateMe).mockRejectedValue(error);
      const auth = useAuthStore();
      auth.setUser(user());

      await expect(auth.updateProfile({ name: "Luigi", surname: null, gender: null })).rejects.toBe(
        error
      );
      expect(auth.user).toEqual(user());
    });

    it("keeps the stores when the same user is updated", async () => {
      vi.mocked(usersApi.updateMe).mockResolvedValue(user({ name: "Luigi" }));
      const auth = useAuthStore();
      auth.setUser(user());
      const resetStore = registeredStoreReset();

      await auth.updateProfile({ name: "Luigi", surname: "Rossi", gender: null });

      expect(resetStore).not.toHaveBeenCalled();
    });
  });

  describe("changePassword", () => {
    const PASSWORDS = { currentPassword: "Secret1!", newPassword: "Secret2!" };

    it("sends the payload and keeps the user signed in", async () => {
      vi.mocked(usersApi.changePassword).mockResolvedValue();
      const auth = useAuthStore();
      auth.setUser(user());

      await auth.changePassword(PASSWORDS);

      expect(usersApi.changePassword).toHaveBeenCalledWith(PASSWORDS);
      expect(auth.user).toEqual(user());
    });

    it("re-throws when the request fails", async () => {
      const error = httpError(401);
      vi.mocked(usersApi.changePassword).mockRejectedValue(error);
      const auth = useAuthStore();
      auth.setUser(user());

      await expect(auth.changePassword(PASSWORDS)).rejects.toBe(error);
      expect(auth.user).toEqual(user());
    });
  });

  describe("deleteAccount", () => {
    it("deletes the account, signs out locally and resets the stores", async () => {
      vi.mocked(usersApi.deleteMe).mockResolvedValue();
      const auth = useAuthStore();
      auth.setUser(user());
      const resetStore = registeredStoreReset();

      await auth.deleteAccount();

      expect(usersApi.deleteMe).toHaveBeenCalledOnce();
      expect(auth.user).toBeNull();
      expect(resetStore).toHaveBeenCalledOnce();
      expect(authApi.signOut).not.toHaveBeenCalled();
    });

    it("keeps the user signed in and re-throws when deletion fails", async () => {
      const error = httpError(500);
      vi.mocked(usersApi.deleteMe).mockRejectedValue(error);
      const auth = useAuthStore();
      auth.setUser(user());
      const resetStore = registeredStoreReset();

      await expect(auth.deleteAccount()).rejects.toBe(error);
      expect(auth.user).toEqual(user());
      expect(resetStore).not.toHaveBeenCalled();
    });
  });

  it("reset signs the user out locally without calling the API", () => {
    const auth = useAuthStore();
    auth.setUser(user());

    auth.reset();

    expect(auth.user).toBeNull();
    expect(authApi.signOut).not.toHaveBeenCalled();
  });
});
