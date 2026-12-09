import { flushPromises, mount } from "@vue/test-utils";
import { createPinia, setActivePinia } from "pinia";
import PrimeVue from "primevue/config";
import { beforeEach, describe, expect, it, vi } from "vitest";
import { createMemoryHistory, createRouter } from "vue-router";

import { routes } from "@/router/routes";
import * as authApi from "@/services/api/auth";
import { ApiError } from "@/services/errors";
import { useAuthStore } from "@/stores/auth";
import type { FieldErrors } from "@/types/form.types";
import type { Locale } from "@/types/locale.types";
import type { User } from "@/types/user.types";
import SignInView from "@/views/SignInView.vue";

import { createTestI18n } from "../helpers/i18n";

vi.mock("@/services/api/auth", () => ({
  signIn: vi.fn(),
  signUp: vi.fn(),
  me: vi.fn(),
  signOut: vi.fn(),
}));

const user = (role: User["role"]): User => ({
  id: "u1",
  role,
  email: "mario@x.io",
  name: "Mario",
  surname: "Rossi",
  gender: null,
  image: null,
  isEmailVerified: true,
  locale: "en",
  createdAt: "2026-01-01T00:00:00.000Z",
  updatedAt: "2026-01-01T00:00:00.000Z",
});

const httpError = (
  status: number,
  code: string,
  message = "Failed",
  fieldErrors: FieldErrors = {}
): ApiError => new ApiError(message, { status, code, fieldErrors });

const invalidCredentials = (): ApiError =>
  httpError(401, "AUTH_INVALID_CREDENTIALS", "Invalid email or password");

const ROUTE_CHUNK_TIMEOUT = { timeout: 5_000 };

async function setup(path = "/sign-in", locale: Locale = "en") {
  const pinia = createPinia();
  setActivePinia(pinia);
  const router = createRouter({ history: createMemoryHistory(), routes });
  await router.push(path);
  const wrapper = mount(SignInView, {
    global: { plugins: [pinia, router, PrimeVue, createTestI18n(locale)] },
  });
  return { wrapper, router };
}

async function submitWith(
  wrapper: Awaited<ReturnType<typeof setup>>["wrapper"],
  email: string,
  password: string
) {
  await wrapper.get("#sign-in-email").setValue(email);
  await wrapper.get("#sign-in-password").setValue(password);
  await wrapper.get("form").trigger("submit");
  await flushPromises();
}

const fieldError = (wrapper: Awaited<ReturnType<typeof setup>>["wrapper"], id: string) =>
  wrapper.find(`#${id}-message`);

beforeEach(() => {
  vi.resetAllMocks();
});

describe("SignInView", () => {
  it("shows client errors and skips the request for an empty form", async () => {
    const { wrapper } = await setup();

    await wrapper.get("form").trigger("submit");
    await flushPromises();

    expect(fieldError(wrapper, "sign-in-email").text()).toBe("Email is required");
    expect(fieldError(wrapper, "sign-in-password").text()).toBe("Password is required");
    expect(authApi.signIn).not.toHaveBeenCalled();
  });

  it("validates the email format on blur", async () => {
    const { wrapper } = await setup();

    await wrapper.get("#sign-in-email").setValue("not-an-email");
    await wrapper.get("#sign-in-email").trigger("blur");

    expect(fieldError(wrapper, "sign-in-email").text()).toBe("Please enter a valid email");
    expect(fieldError(wrapper, "sign-in-password").exists()).toBe(false);
  });

  it("signs in with a trimmed email and goes to the menu", async () => {
    vi.mocked(authApi.signIn).mockResolvedValue({ accessToken: "t", user: user("user") });
    const { wrapper, router } = await setup();

    await submitWith(wrapper, "  mario@x.io ", "Secret1!");

    expect(authApi.signIn).toHaveBeenCalledWith({ email: "mario@x.io", password: "Secret1!" });
    expect(useAuthStore().user?.email).toBe("mario@x.io");
    await vi.waitFor(() => {
      expect(router.currentRoute.value.name).toBe("menu");
    }, ROUTE_CHUNK_TIMEOUT);
  });

  it("sends an admin to the dashboard", async () => {
    vi.mocked(authApi.signIn).mockResolvedValue({ accessToken: "t", user: user("admin") });
    const { wrapper, router } = await setup();

    await submitWith(wrapper, "ada@x.io", "Secret1!");

    await vi.waitFor(() => {
      expect(router.currentRoute.value.name).toBe("admin-dashboard");
    }, ROUTE_CHUNK_TIMEOUT);
  });

  it("returns to a safe redirect query", async () => {
    vi.mocked(authApi.signIn).mockResolvedValue({ accessToken: "t", user: user("user") });
    const { wrapper, router } = await setup("/sign-in?redirect=/my-orders/abc");

    await submitWith(wrapper, "mario@x.io", "Secret1!");

    await vi.waitFor(() => {
      expect(router.currentRoute.value.fullPath).toBe("/my-orders/abc");
    }, ROUTE_CHUNK_TIMEOUT);
  });

  it("ignores an external redirect query", async () => {
    vi.mocked(authApi.signIn).mockResolvedValue({ accessToken: "t", user: user("user") });
    const { wrapper, router } = await setup("/sign-in?redirect=//evil.example");

    await submitWith(wrapper, "mario@x.io", "Secret1!");

    await vi.waitFor(() => {
      expect(router.currentRoute.value.name).toBe("menu");
    }, ROUTE_CHUNK_TIMEOUT);
  });

  it("shows the credentials alert when the credentials are invalid", async () => {
    vi.mocked(authApi.signIn).mockRejectedValue(invalidCredentials());
    const { wrapper, router } = await setup();

    await submitWith(wrapper, "mario@x.io", "wrong");

    expect(wrapper.get("[data-test='form-error']").text()).toBe("Invalid email or password");
    expect(router.currentRoute.value.name).toBe("sign-in");
  });

  it("shows the throttle message when there are too many requests", async () => {
    vi.mocked(authApi.signIn).mockRejectedValue(
      httpError(429, "TOO_MANY_REQUESTS", "ThrottlerException: Too Many Requests")
    );
    const { wrapper } = await setup();

    await submitWith(wrapper, "mario@x.io", "Secret1!");

    expect(wrapper.get("[data-test='form-error']").text()).toBe(
      "Too many attempts, try again in a minute"
    );
  });

  it("maps server field errors onto the fields and clears them on edit", async () => {
    vi.mocked(authApi.signIn).mockRejectedValue(
      httpError(400, "VALIDATION_FAILED", "Validation failed", {
        email: [{ code: "validation.emailInvalid", message: "Invalid email format" }],
      })
    );
    const { wrapper } = await setup();

    await submitWith(wrapper, "mario@x.io", "Secret1!");

    expect(fieldError(wrapper, "sign-in-email").text()).toBe("Please enter a valid email");
    expect(wrapper.find("[data-test='form-error']").exists()).toBe(false);

    await wrapper.get("#sign-in-email").setValue("mario@x.it");

    expect(fieldError(wrapper, "sign-in-email").exists()).toBe(false);
  });

  it("shows the network message when the server is unreachable", async () => {
    vi.mocked(authApi.signIn).mockRejectedValue(
      new ApiError("Network Error", { status: undefined, code: "NETWORK_ERROR" })
    );
    const { wrapper } = await setup();

    await submitWith(wrapper, "mario@x.io", "Secret1!");

    expect(wrapper.get("[data-test='form-error']").text()).toContain("Unable to reach the server");
  });

  it("clears the alert on the next submit", async () => {
    vi.mocked(authApi.signIn)
      .mockRejectedValueOnce(invalidCredentials())
      .mockReturnValueOnce(new Promise(() => undefined));
    const { wrapper } = await setup();

    await submitWith(wrapper, "mario@x.io", "wrong");
    await wrapper.get("form").trigger("submit");
    await flushPromises();

    expect(wrapper.find("[data-test='form-error']").exists()).toBe(false);
  });

  it("links to sign-up", async () => {
    const { wrapper } = await setup();

    const link = wrapper.get("a[href='/sign-up']");
    expect(link.text()).toBe("Create one");
  });

  describe("in German", () => {
    it("translates the heading and the sign-up link", async () => {
      const { wrapper } = await setup("/sign-in", "de");

      expect(wrapper.get("h1").text()).toBe("Willkommen zurück");
      expect(wrapper.get("a[href='/sign-up']").text()).toBe("Jetzt erstellen");
    });

    it("shows the required-field messages in German", async () => {
      const { wrapper } = await setup("/sign-in", "de");

      await wrapper.get("form").trigger("submit");
      await flushPromises();

      expect(fieldError(wrapper, "sign-in-email").text()).toBe("E-Mail-Adresse ist erforderlich");
      expect(fieldError(wrapper, "sign-in-password").text()).toBe("Passwort ist erforderlich");
    });

    it("shows the invalid-credentials alert in German", async () => {
      vi.mocked(authApi.signIn).mockRejectedValue(invalidCredentials());
      const { wrapper } = await setup("/sign-in", "de");

      await submitWith(wrapper, "mario@x.io", "wrong");

      expect(wrapper.get("[data-test='form-error']").text()).toBe(
        "E-Mail-Adresse oder Passwort ist falsch"
      );
    });
  });
});
