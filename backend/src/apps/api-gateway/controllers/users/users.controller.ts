import {
  Body,
  Controller,
  Delete,
  Get,
  HttpCode,
  HttpStatus,
  Inject,
  Logger,
  Param,
  ParseUUIDPipe,
  Patch,
  Put,
  Query,
  Res,
  UploadedFile,
  UseInterceptors,
} from "@nestjs/common";
import type { Response } from "express";
import { FileInterceptor } from "@nestjs/platform-express";
import { ApiBearerAuth, ApiTags } from "@nestjs/swagger";
import {
  ApiChangePasswordUser,
  ApiFindAllUser,
  ApiFindOneUser,
  ApiRemoveAvatarUser,
  ApiRemoveMeUser,
  ApiUpdateMeUser,
  ApiUpdateMyLocaleUser,
  ApiUpdateUserRole,
  ApiUploadAvatarUser,
} from "./users.api-docs.ts";
import { CurrentUser } from "../../../../libs/auth/decorators/current-user.decorator.ts";
import type { JwtPayload } from "../../../../libs/auth/jwt-payload.schema.ts";
import { PaginatedResponseDto } from "../../../../libs/pagination/paginated-response.dto.ts";
import { ZodValidationPipe } from "../../../../libs/validation/zod-validation.pipe.ts";
import {
  FILE_STORAGE,
  FileCategory,
  FileValidationPipe,
  fileMulterOptions,
} from "../../../../libs/upload/index.ts";
import type { IFileStorage } from "../../../../libs/upload/index.ts";
import { ChangePasswordDto } from "../../../identity-service/users/dto/change-password.dto.ts";
import { UpdateUserDto } from "../../../identity-service/users/dto/update-user.dto.ts";
import { UpdateUserLocaleDto } from "../../../identity-service/users/dto/update-user-locale.dto.ts";
import { UserResponseDto } from "../../../identity-service/users/dto/user-response.dto.ts";
import {
  changePasswordSchema,
  listUsersQuerySchema,
  updateUserSchema,
  updateUserLocaleSchema,
  updateUserRoleSchema,
} from "../../../identity-service/users/user.schema.ts";
import { IdentityClient } from "../../clients/identity.client.ts";
import { COOKIE_NAME, type Role } from "../../../../libs/auth/auth.constant.ts";
import { authCookieOptions } from "../../../../libs/auth/auth-cookie.util.ts";
import { Can } from "../../../../libs/auth/decorators/can.decorator.ts";
import { Permission } from "../../../../libs/auth/permission.constant.ts";
import { UpdateUserRoleDto } from "../../../identity-service/users/dto/update-user-role.dto.ts";

@ApiTags("Users")
@ApiBearerAuth()
@Controller("users")
export class UsersController {
  private readonly logger = new Logger(UsersController.name);

  constructor(
    private readonly usersService: IdentityClient,
    @Inject(FILE_STORAGE)
    private readonly images: IFileStorage
  ) {}

  @Get()
  @Can(Permission.USER_READ_ANY)
  @ApiFindAllUser()
  async findAll(
    @Query(new ZodValidationPipe(listUsersQuerySchema))
    query: {
      page: number;
      limit: number;
      search?: string;
      role?: Role;
    }
  ): Promise<PaginatedResponseDto<UserResponseDto>> {
    return this.usersService.findAll(query.page, query.limit, query.search, query.role);
  }

  @Get(":id")
  @Can(Permission.USER_READ_ANY)
  @ApiFindOneUser()
  async findOne(@Param("id", ParseUUIDPipe) id: string): Promise<UserResponseDto> {
    return this.usersService.findById(id);
  }

  @Patch(":id/role")
  @Can(Permission.USER_ROLE_WRITE)
  @ApiUpdateUserRole()
  async updateRole(
    @CurrentUser() currentUser: JwtPayload,
    @Param("id", ParseUUIDPipe) id: string,
    @Body(new ZodValidationPipe(updateUserRoleSchema)) dto: UpdateUserRoleDto
  ): Promise<UserResponseDto> {
    return this.usersService.setRole(id, dto.role, currentUser.sub);
  }

  @Put("me")
  @Can(Permission.USER_MANAGE_OWN)
  @ApiUpdateMeUser()
  async updateMe(
    @CurrentUser() currentUser: JwtPayload,
    @Body(new ZodValidationPipe(updateUserSchema)) dto: UpdateUserDto
  ): Promise<UserResponseDto> {
    return this.usersService.update(currentUser.sub, dto);
  }

  @Patch("me/image")
  @Can(Permission.USER_MANAGE_OWN)
  @UseInterceptors(FileInterceptor("image", fileMulterOptions(FileCategory.USERS)))
  @ApiUploadAvatarUser()
  async uploadAvatar(
    @CurrentUser() currentUser: JwtPayload,
    @UploadedFile(new FileValidationPipe(FileCategory.USERS)) image: Express.Multer.File
  ): Promise<UserResponseDto> {
    const imagePath = await this.images.save(FileCategory.USERS, image);
    try {
      return await this.usersService.setImage(currentUser.sub, imagePath);
    } catch (error) {
      this.logger.warn(
        `Setting avatar ${imagePath} on user ${currentUser.sub} failed, the object may be orphaned: ${String(error)}`
      );
      throw error;
    }
  }

  @Delete("me/image")
  @Can(Permission.USER_MANAGE_OWN)
  @ApiRemoveAvatarUser()
  async removeAvatar(@CurrentUser() currentUser: JwtPayload): Promise<UserResponseDto> {
    return this.usersService.removeImage(currentUser.sub);
  }

  @Patch("me/locale")
  @Can(Permission.USER_MANAGE_OWN)
  @ApiUpdateMyLocaleUser()
  async updateLocale(
    @CurrentUser() currentUser: JwtPayload,
    @Body(new ZodValidationPipe(updateUserLocaleSchema)) dto: UpdateUserLocaleDto
  ): Promise<UserResponseDto> {
    return this.usersService.setLocale(currentUser.sub, dto.locale);
  }

  @Patch("me/password")
  @Can(Permission.USER_MANAGE_OWN)
  @HttpCode(HttpStatus.NO_CONTENT)
  @ApiChangePasswordUser()
  async changePassword(
    @CurrentUser() currentUser: JwtPayload,
    @Body(new ZodValidationPipe(changePasswordSchema)) dto: ChangePasswordDto
  ): Promise<void> {
    await this.usersService.changePassword(currentUser.sub, dto);
  }

  @Delete("me")
  @Can(Permission.USER_MANAGE_OWN)
  @HttpCode(HttpStatus.NO_CONTENT)
  @ApiRemoveMeUser()
  async removeMe(
    @CurrentUser() currentUser: JwtPayload,
    @Res({ passthrough: true }) res: Response
  ): Promise<void> {
    await this.usersService.remove(currentUser.sub);
    res.clearCookie(COOKIE_NAME, authCookieOptions());
  }
}
