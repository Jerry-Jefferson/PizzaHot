import { escapeHtml } from "./escape-html.util.ts";
import { emailMessages } from "./i18n/index.ts";

export interface EmailTemplate {
  subject: string;
  html: string;
}

export function accountRegisteredTemplate(
  data: Record<string, unknown>,
  locale: unknown
): EmailTemplate {
  const messages = emailMessages(locale);
  const text = messages.accountRegistered;
  const name = typeof data.name === "string" ? escapeHtml(data.name) : null;

  return {
    subject: text.subject,
    html: `
      <div style="font-family: Arial, sans-serif; max-width: 600px; margin: 0 auto; padding: 20px;">
        <h1 style="color: #e53e3e;">${text.heading}</h1>
        <p>${text.greeting(name)}</p>
        <p>${text.created}</p>
        <p>${text.browse}</p>
        <hr style="border: none; border-top: 1px solid #eee; margin: 20px 0;" />
        <p style="color: #888; font-size: 12px;">${messages.footer}</p>
      </div>
    `,
  };
}
