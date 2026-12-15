import type { EmailTemplate } from "./account-registered.template.ts";
import { emailMessages } from "./i18n/index.ts";

export function accountDeletedTemplate(locale: unknown): EmailTemplate {
  const messages = emailMessages(locale);
  const text = messages.accountDeleted;

  return {
    subject: text.subject,
    html: `
      <div style="font-family: Arial, sans-serif; max-width: 600px; margin: 0 auto; padding: 20px;">
        <h1 style="color: #e53e3e;">${text.heading}</h1>
        <p>${text.deleted}</p>
        <p>${text.dataRemoved}</p>
        <p>${text.notYou}</p>
        <hr style="border: none; border-top: 1px solid #eee; margin: 20px 0;" />
        <p style="color: #888; font-size: 12px;">${messages.footer}</p>
      </div>
    `,
  };
}
