import { ApiProperty } from "@nestjs/swagger";
import { SUPPORTED_LOCALES, type Locale } from "../../../../libs/contracts/index.ts";

export class UpdateUserLocaleDto {
  @ApiProperty({
    enum: SUPPORTED_LOCALES,
    example: "de",
    description: "The language the user's emails are sent in",
  })
  locale: Locale;
}
