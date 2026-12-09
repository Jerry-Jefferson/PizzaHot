import { ApiProperty } from "@nestjs/swagger";
import { Gender } from "../constants/gender.constant.ts";
import { Role } from "../../../../libs/auth/auth.constant.ts";
import { User } from "../user.entity.ts";
import { SUPPORTED_LOCALES, type Locale } from "../../../../libs/contracts/index.ts";

export class UserResponseDto {
  @ApiProperty({ example: "550e8400-e29b-41d4-a716-446655440000", format: "uuid" })
  id: string;

  @ApiProperty({ enum: Role, example: Role.USER })
  role: Role;

  @ApiProperty({ example: "john@example.com" })
  email: string;

  @ApiProperty({ example: "John", nullable: true })
  name: string | null;

  @ApiProperty({ example: "Doe", nullable: true })
  surname: string | null;

  @ApiProperty({ enum: Gender, example: Gender.MALE, nullable: true })
  gender: Gender | null;

  @ApiProperty({ example: "https://example.com/avatar.jpg", nullable: true })
  image: string | null;

  @ApiProperty({ example: true })
  isEmailVerified: boolean;

  @ApiProperty({ enum: SUPPORTED_LOCALES, example: "en" })
  locale: Locale;

  @ApiProperty()
  createdAt: Date;

  @ApiProperty()
  updatedAt: Date;

  static fromEntity(user: User): UserResponseDto {
    const dto = new UserResponseDto();
    dto.id = user.id;
    dto.role = user.role;
    dto.email = user.email;
    dto.name = user.name;
    dto.surname = user.surname;
    dto.gender = user.gender;
    dto.image = user.image;
    dto.isEmailVerified = user.isEmailVerified;
    dto.locale = user.locale;
    dto.createdAt = user.createdAt;
    dto.updatedAt = user.updatedAt;
    return dto;
  }

  static fromEntities(users: User[]): UserResponseDto[] {
    return users.map((user) => UserResponseDto.fromEntity(user));
  }
}
