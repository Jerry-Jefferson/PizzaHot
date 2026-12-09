import vueI18n from "@intlify/eslint-plugin-vue-i18n";
import { defineConfig, globalIgnores } from "eslint/config";
import tseslint from "typescript-eslint";
import vueParser from "vue-eslint-parser";

// Kept apart from eslint.config.ts because the plugin's presets set the parser for every file
// (JSON included), which would clash with the type-aware TypeScript rules. `npm run lint` runs both.
// Unused keys are checked in tests/unit/locales/locales.spec.ts: many keys are reached through
// MessageKey-typed constants or backend error codes, which no-unused-keys cannot see.
export default defineConfig(
  globalIgnores(["**/dist/**", "**/coverage/**", "**/node_modules/**"]),

  vueI18n.configs.recommended,

  {
    name: "i18n/sources",
    files: ["src/**/*.{ts,vue}"],
    languageOptions: {
      parser: vueParser,
      parserOptions: {
        parser: tseslint.parser,
        extraFileExtensions: [".vue"],
        sourceType: "module",
      },
    },
  },

  {
    name: "i18n/rules",
    settings: {
      "vue-i18n": {
        localeDir: {
          pattern: "./src/locales/*/*.json",
          localePattern: /^.*[\\/](?<locale>[A-Za-z0-9-_]+)[\\/][^\\/]+\.json$/,
          localeKey: "path",
        },
        messageSyntaxVersion: "^11.0.0",
      },
    },
    rules: {
      "@intlify/vue-i18n/no-raw-text": ["error", { ignorePattern: String.raw`^[\s*/…×·−-]+$` }],
      "@intlify/vue-i18n/no-missing-keys": "error",
      "@intlify/vue-i18n/key-format-style": ["error", "camelCase"],
      "@intlify/vue-i18n/no-html-messages": "error",
      "@intlify/vue-i18n/no-v-html": "error",
      "@intlify/vue-i18n/valid-message-syntax": "error",
    },
  }
);
