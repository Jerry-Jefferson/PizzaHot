import { ApiProperty } from "@nestjs/swagger";
import { SUCCESS_CODES, type SuccessCode } from "../../../../libs/contracts/index.ts";

export class EmailVerificationResponseDto {
  @ApiProperty({ enum: Object.values(SUCCESS_CODES), example: SUCCESS_CODES.EMAIL_VERIFIED })
  code: SuccessCode;

  @ApiProperty({ example: "Email successfully verified" })
  message: string;

  constructor(code: SuccessCode, message: string) {
    this.code = code;
    this.message = message;
  }
}
