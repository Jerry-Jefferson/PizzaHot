import { z } from "zod";
import { SUPPORTED_LOCALES } from "../../../../libs/contracts/index.ts";

export const localeSchema = z.enum(SUPPORTED_LOCALES, {
  error: `Locale must be one of: ${SUPPORTED_LOCALES.join(", ")}`,
});
