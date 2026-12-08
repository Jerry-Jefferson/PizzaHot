import vueI18n from "@intlify/eslint-plugin-vue-i18n";
import { defineConfig, globalIgnores } from "eslint/config";
import tseslint from "typescript-eslint";
import vueParser from "vue-eslint-parser";

// Localization checks, run with `npm run lint:i18n`. Warnings while the UI is being migrated
// (localization.md, phases 2–4); they become errors in the main config in phase 7.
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
      "@intlify/vue-i18n/no-raw-text": ["warn", { ignorePattern: String.raw`^[\s*/…×·−-]+$` }],
      "@intlify/vue-i18n/no-missing-keys": "warn",
      "@intlify/vue-i18n/no-unused-keys": ["warn", { src: "./src", extensions: [".ts", ".vue"] }],
      "@intlify/vue-i18n/key-format-style": ["warn", "camelCase"],
      "@intlify/vue-i18n/no-html-messages": "warn",
      "@intlify/vue-i18n/no-v-html": "warn",
      "@intlify/vue-i18n/valid-message-syntax": "warn",
    },
  }
);
