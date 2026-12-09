export const en = {
  footer: "This is an automated message from PizzaHot. Please do not reply.",
  accountRegistered: {
    subject: "Welcome to PizzaHot!",
    heading: "Welcome to PizzaHot! 🍕",
    greeting: (name: string | null): string => `Hi ${name ?? "there"},`,
    created: "Your account has been successfully created. We're excited to have you on board!",
    browse: "You can now browse our menu.",
  },
  accountDeleted: {
    subject: "Your PizzaHot account has been deleted",
    heading: "Account Deleted",
    deleted: "Your PizzaHot account has been successfully deleted.",
    dataRemoved: "All your personal data has been removed from our system.",
    notYou: "If you did not request this action, please contact our support team immediately.",
  },
  emailVerification: {
    subject: "Verify your PizzaHot email",
    heading: "PizzaHot Email Verification 🍕",
    greeting: (name: string | null): string => `Hello ${name ?? "there"},`,
    intro:
      "Thank you for signing up for PizzaHot! Please confirm whether you want to verify this email address for your account.",
    expiry: "This verification link will expire in 30 minutes.",
    accept: "✅ Accept &amp; Verify Email",
    decline: "❌ Decline Verification",
    acceptLinkLabel: "Direct Accept link:",
    declineLinkLabel: "Direct Decline link:",
    notYou:
      "If you did not create a PizzaHot account, you can safely decline or ignore this email.",
  },
};

export type EmailMessages = typeof en;
