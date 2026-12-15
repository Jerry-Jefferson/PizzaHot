import type { EmailMessages } from "./en.ts";

export const de = {
  footer: "Dies ist eine automatische Nachricht von PizzaHot. Bitte antworte nicht darauf.",
  accountRegistered: {
    subject: "Willkommen bei PizzaHot!",
    heading: "Willkommen bei PizzaHot! 🍕",
    greeting: (name: string | null): string => (name ? `Hallo ${name},` : "Hallo,"),
    created: "Dein Konto wurde erfolgreich erstellt. Schön, dass du dabei bist!",
    browse: "Du kannst jetzt unsere Speisekarte durchstöbern.",
  },
  accountDeleted: {
    subject: "Dein PizzaHot-Konto wurde gelöscht",
    heading: "Konto gelöscht",
    deleted: "Dein PizzaHot-Konto wurde erfolgreich gelöscht.",
    dataRemoved: "Alle deine persönlichen Daten wurden aus unserem System entfernt.",
    notYou: "Wenn du das nicht veranlasst hast, wende dich bitte umgehend an unser Support-Team.",
  },
  emailVerification: {
    subject: "Bestätige deine E-Mail-Adresse für PizzaHot",
    heading: "PizzaHot E-Mail-Bestätigung 🍕",
    greeting: (name: string | null): string => (name ? `Hallo ${name},` : "Hallo,"),
    intro:
      "Danke für deine Registrierung bei PizzaHot! Bitte bestätige, ob du diese E-Mail-Adresse für dein Konto verifizieren möchtest.",
    expiry: "Dieser Bestätigungslink ist 30 Minuten lang gültig.",
    accept: "✅ Annehmen &amp; E-Mail bestätigen",
    decline: "❌ Bestätigung ablehnen",
    acceptLinkLabel: "Direkter Link zum Annehmen:",
    declineLinkLabel: "Direkter Link zum Ablehnen:",
    notYou:
      "Wenn du kein PizzaHot-Konto erstellt hast, kannst du diese E-Mail ablehnen oder einfach ignorieren.",
  },
} satisfies EmailMessages;
