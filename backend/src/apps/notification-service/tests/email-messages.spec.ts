import { describe, it, expect } from "@jest/globals";
import { accountDeletedTemplate } from "../templates/account-deleted.template.ts";
import { accountRegisteredTemplate } from "../templates/account-registered.template.ts";
import { emailVerificationTemplate } from "../templates/email-verification.template.ts";
import { emailMessages } from "../templates/i18n/index.ts";
import { de } from "../templates/i18n/de.ts";
import { en } from "../templates/i18n/en.ts";

const BACKEND_URL = "http://localhost:3000";

describe("emailMessages", () => {
  it.each([
    ["en", en],
    ["de", de],
  ])("returns the %s messages for a supported locale", (locale, expected) => {
    const messages = emailMessages(locale);

    expect(messages).toBe(expected);
  });

  it.each([undefined, null, "fr", "DE", 42])("falls back to English for %p", (locale) => {
    const messages = emailMessages(locale);

    expect(messages).toBe(en);
  });
});

describe("accountRegisteredTemplate", () => {
  it("renders the welcome email in German", () => {
    const template = accountRegisteredTemplate({ name: "Anna" }, "de");

    expect(template.subject).toBe("Willkommen bei PizzaHot!");
    expect(template.html).toContain("Hallo Anna,");
    expect(template.html).toContain(de.accountRegistered.created);
    expect(template.html).toContain(de.footer);
  });

  it.each([
    ["en", "Hi there,"],
    ["de", "Hallo,"],
  ])("greets a user without a name in %s", (locale, greeting) => {
    const template = accountRegisteredTemplate({}, locale);

    expect(template.html).toContain(`<p>${greeting}</p>`);
  });
});

describe("accountDeletedTemplate", () => {
  it("renders the deletion email in German", () => {
    const template = accountDeletedTemplate("de");

    expect(template.subject).toBe("Dein PizzaHot-Konto wurde gelöscht");
    expect(template.html).toContain(de.accountDeleted.dataRemoved);
    expect(template.html).toContain(de.accountDeleted.notYou);
  });

  it("renders the deletion email in English for an unknown locale", () => {
    const template = accountDeletedTemplate("fr");

    expect(template.subject).toBe("Your PizzaHot account has been deleted");
    expect(template.html).toContain(en.accountDeleted.dataRemoved);
  });
});

describe("emailVerificationTemplate", () => {
  it("renders the verification email in German with the same links", () => {
    const template = emailVerificationTemplate(
      { name: "Anna", verificationToken: "token-1" },
      BACKEND_URL,
      "de"
    );

    expect(template.subject).toBe("Bestätige deine E-Mail-Adresse für PizzaHot");
    expect(template.html).toContain("Hallo Anna,");
    expect(template.html).toContain(de.emailVerification.expiry);
    expect(template.html).toContain(de.emailVerification.accept);
    expect(template.html).toContain(
      "http://localhost:3000/api/auth/verify-email/accept?token=token-1"
    );
    expect(template.html).toContain(
      "http://localhost:3000/api/auth/verify-email/decline?token=token-1"
    );
  });

  it("greets a user without a name in German", () => {
    const template = emailVerificationTemplate({ verificationToken: "token-1" }, BACKEND_URL, "de");

    expect(template.html).toContain("Hallo,</p>");
  });
});
