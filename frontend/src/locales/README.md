# Locales

`en/` is the source of truth; `de/` must have the same keys and the same `{placeholders}`. One JSON file per namespace, merged in each locale's `index.ts`. The rules for using messages in code are in the `vue-component` skill.

Checks:

- `npm run type-check`: `de/index.ts` is `satisfies MessageSchema`, and `t()` only accepts existing keys.
- `npm run lint`: no raw template text, no missing keys, camelCase keys, valid message syntax.
- `tests/unit/locales/locales.spec.ts`: same keys and placeholders in both locales, no empty messages, and every key used somewhere in `src` (except `errors.api.*` and `validation.*`, which are reached through backend codes).

Backend codes:

- `errors.api.<camelCaseCode>` translates `ERROR_CODES.<UPPER_SNAKE_CODE>` (`USER_EMAIL_TAKEN` → `errors.api.userEmailTaken`).
- `validation.*` keys are the backend's `VALIDATION_ISSUE_CODES` values as they are (`validation.minLength`).

## German style

- Address the user informally: **du**, **dein** (`Bitte prüfe deine Verbindung …`), never *Sie*.
- Buttons and menu items use the infinitive (`Speichern`, `In den Warenkorb legen`); toasts and descriptions are full sentences.
- Write email as **E-Mail**.

## Glossary

| English | German |
|---|---|
| order | Bestellung |
| cart | Warenkorb |
| checkout | Kasse |
| menu | Speisekarte |
| delivery | Lieferung |
| pickup | Abholung |
| promo code | Aktionscode |
| discount | Rabatt |
| ingredient | Zutat |
| account | Konto |
| customer | Kunde |
| payment | Zahlung |
| cash | Bar |
| password | Passwort |
| profile | Profil |
| sign in / sign out | Anmelden / Abmelden |
| sign up | Registrieren |
