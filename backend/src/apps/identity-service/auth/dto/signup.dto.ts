import { ApiProperty, ApiPropertyOptional } from "@nestjs/swagger";
import { Gender } from "../../users/constants/gender.constant.ts";
import { SUPPORTED_LOCALES, type Locale } from "../../../../libs/contracts/index.ts";

export class SignupDto {
  @ApiProperty({ example: "john@example.com" })
  email: string;

  @ApiProperty({ example: "P@ssword123!!", minLength: 10 })
  password: string;

  @ApiProperty({ example: "P@ssword123!!" })
  confirmPassword: string;

  @ApiPropertyOptional({ example: "John" })
  name?: string;

  @ApiPropertyOptional({ example: "Doe" })
  surname?: string;

  @ApiPropertyOptional({ enum: Gender, example: Gender.MALE })
  gender?: Gender;

  @ApiPropertyOptional({
    enum: SUPPORTED_LOCALES,
    example: "en",
    description: "The language the user's emails are sent in. Defaults to en",
  })
  locale?: Locale;
}
