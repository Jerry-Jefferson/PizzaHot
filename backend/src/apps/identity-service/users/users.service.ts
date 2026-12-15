import { Inject, Injectable, Logger, HttpStatus } from "@nestjs/common";
import bcrypt from "bcrypt";
import { SALT_ROUNDS } from "./constants/salt.constant.ts";
import { ChangePasswordDto } from "./dto/change-password.dto.ts";
import { CreateUserDto } from "./dto/create-user.dto.ts";
import { UpdateUserDto } from "./dto/update-user.dto.ts";
import { Role } from "../../../libs/auth/auth.constant.ts";
import { User } from "./user.entity.ts";
import { USERS_REPOSITORY } from "../../../libs/database/tokens.ts";
import type { IUsersRepository } from "./user.types.ts";
import type { ClientProxy } from "@nestjs/microservices";
import { DEFAULT_LOCALE, ERROR_CODES, EVENTS } from "../../../libs/contracts/index.ts";
import type {
  CriticalErrorEvent,
  Locale,
  UserDeletedEvent,
} from "../../../libs/contracts/index.ts";
import { EVENTS_CLIENT } from "../../../libs/messaging/tokens.constant.ts";
import { UserResponseDto } from "./dto/user-response.dto.ts";
import { FILE_STORAGE } from "../../../libs/upload/index.ts";
import type { IFileStorage } from "../../../libs/upload/index.ts";
import type { PaginatedResult } from "../../../libs/pagination/pagination.types.ts";
import { DomainException } from "../../../libs/errors/index.ts";

@Injectable()
export class UsersService {
  private readonly logger = new Logger(UsersService.name);

  constructor(
    @Inject(USERS_REPOSITORY)
    private readonly usersRepository: IUsersRepository,
    @Inject(EVENTS_CLIENT)
    private readonly events: ClientProxy,
    @Inject(FILE_STORAGE)
    private readonly images: IFileStorage
  ) {}

  async create(dto: CreateUserDto): Promise<User> {
    return this.createWithRole(dto, Role.USER);
  }

  async createWithRole(dto: CreateUserDto, role: Role): Promise<User> {
    const existing = await this.usersRepository.findByEmail(dto.email);
    if (existing) {
      throw new DomainException(
        HttpStatus.CONFLICT,
        ERROR_CODES.USER_EMAIL_TAKEN,
        "User with this email already exists"
      );
    }

    const passwordHash = await bcrypt.hash(dto.password, SALT_ROUNDS);

    const user = this.usersRepository.create({
      email: dto.email,
      passwordHash,
      name: dto.name,
      surname: dto.surname,
      gender: dto.gender,
      locale: dto.locale ?? DEFAULT_LOCALE,
      role,
      isEmailVerified: dto.isEmailVerified ?? false,
      verificationToken: dto.verificationToken ?? null,
      verificationTokenExpiresAt: dto.verificationTokenExpiresAt ?? null,
    });

    return this.usersRepository.save(user);
  }

  async setEmailVerified(id: string, isEmailVerified: boolean): Promise<void> {
    await this.usersRepository.update(id, { isEmailVerified });
  }

  async findByVerificationToken(token: string): Promise<User | null> {
    return this.usersRepository.findByVerificationToken(token);
  }

  async updateVerificationStatus(id: string, data: Partial<User>): Promise<void> {
    await this.usersRepository.update(id, data);
  }

  async findAll(
    page: number,
    limit: number,
    search?: string,
    role?: Role
  ): Promise<PaginatedResult<UserResponseDto>> {
    const { data, total } = await this.usersRepository.findPaginated(page, limit, search, role);
    return { data: UserResponseDto.fromEntities(data), total };
  }

  async findEntityById(id: string): Promise<User> {
    const user = await this.usersRepository.findById(id);
    if (!user) {
      throw new DomainException(
        HttpStatus.NOT_FOUND,
        ERROR_CODES.USER_NOT_FOUND,
        `User with id "${id}" not found`,
        { userId: id }
      );
    }

    return user;
  }

  async findById(id: string): Promise<UserResponseDto> {
    return UserResponseDto.fromEntity(await this.findEntityById(id));
  }

  async findByEmail(email: string): Promise<User | null> {
    return this.usersRepository.findByEmail(email);
  }

  async update(id: string, dto: UpdateUserDto): Promise<UserResponseDto> {
    await this.findById(id);

    await this.usersRepository.update(id, dto);

    const updated = await this.findById(id);
    this.logger.log(`User profile updated: ${updated.email} (id: ${id})`);
    return updated;
  }

  async setImagePath(id: string, imagePath: string): Promise<UserResponseDto> {
    const existing = await this.usersRepository.findById(id);
    if (!existing) {
      await this.images.remove(imagePath);
      throw new DomainException(
        HttpStatus.NOT_FOUND,
        ERROR_CODES.USER_NOT_FOUND,
        `User with id "${id}" not found`,
        { userId: id }
      );
    }

    if (existing.image !== imagePath) {
      const oldAvatarWasThere = await this.images.remove(existing.image);
      if (existing.image && !oldAvatarWasThere) {
        this.notifyMissingAvatar(existing, "replaced");
      }
    }

    await this.usersRepository.update(id, { image: imagePath });

    this.logger.log(`User avatar updated: ${existing.email} (id: ${id})`);
    return this.findById(id);
  }

  async removeImage(id: string): Promise<UserResponseDto> {
    const user = await this.findEntityById(id);
    if (!user.image) {
      return UserResponseDto.fromEntity(user);
    }

    const avatarWasThere = await this.images.remove(user.image);
    if (!avatarWasThere) {
      this.notifyMissingAvatar(user, "removed");
    }

    await this.usersRepository.update(id, { image: null });

    this.logger.log(`User avatar removed: ${user.email} (id: ${id})`);
    return this.findById(id);
  }

  async setLocale(id: string, locale: Locale): Promise<UserResponseDto> {
    const user = await this.findEntityById(id);

    if (user.locale === locale) {
      return UserResponseDto.fromEntity(user);
    }

    await this.usersRepository.update(id, { locale });
    this.logger.log(`User locale changed: ${user.email} (id: ${id}) ${user.locale} -> ${locale}`);

    return this.findById(id);
  }

  async setRole(id: string, role: Role, actingUserId: string): Promise<UserResponseDto> {
    const user = await this.findEntityById(id);

    if (user.role === role) {
      return UserResponseDto.fromEntity(user);
    }

    if (id === actingUserId) {
      throw new DomainException(
        HttpStatus.BAD_REQUEST,
        ERROR_CODES.USER_OWN_ROLE_CHANGE,
        "You cannot change your own role"
      );
    }

    if (user.role === Role.ADMIN) {
      const admins = await this.usersRepository.countByRole(Role.ADMIN);
      if (admins <= 1) {
        throw new DomainException(
          HttpStatus.BAD_REQUEST,
          ERROR_CODES.USER_LAST_ADMIN,
          "Cannot demote the last remaining admin"
        );
      }
    }

    await this.usersRepository.update(id, { role });
    this.logger.log(`Role changed: ${user.email} (id: ${id}) ${user.role} -> ${role}`);

    return this.findById(id);
  }

  async remove(id: string): Promise<void> {
    const user = await this.findEntityById(id);
    const email = user.email;

    try {
      const avatarWasThere = await this.images.remove(user.image);
      if (user.image && !avatarWasThere) {
        this.notifyMissingAvatar(user, "deleted");
      }
    } catch (error) {
      this.logger.error(`Failed to delete avatar of ${email}: ${String(error)}`);
    }

    const deleted = await this.usersRepository.remove(id);
    if (!deleted) {
      throw new DomainException(
        HttpStatus.NOT_FOUND,
        ERROR_CODES.USER_NOT_FOUND,
        `User with id "${id}" not found`,
        { userId: id }
      );
    }

    const event: UserDeletedEvent = { userId: id, email, name: null, locale: user.locale };

    try {
      this.events.emit(EVENTS.userDeleted, event);
    } catch (error) {
      this.logger.error(`Failed to publish user.deleted for ${email}: ${String(error)}`);
    }

    this.logger.log(`User deleted: ${email} (id: ${id})`);
  }

  private notifyMissingAvatar(user: User, action: "deleted" | "removed" | "replaced"): void {
    const event: CriticalErrorEvent = {
      message: `Avatar file of user ${user.email} (${user.id}) was already missing when it was ${action}. The database pointed at ${user.image}. An unreferenced object may be left in the media bucket.`,
      errorType: "UserAvatarMissing",
      path: user.image ?? undefined,
      timestamp: new Date().toISOString(),
    };

    try {
      this.events.emit(EVENTS.criticalError, event);
    } catch (error) {
      this.logger.error(`Failed to publish missing avatar alert: ${String(error)}`);
    }
  }

  async changePassword(id: string, dto: ChangePasswordDto): Promise<void> {
    const user = await this.findEntityById(id);

    const isCurrentPasswordValid = await bcrypt.compare(dto.currentPassword, user.passwordHash);
    if (!isCurrentPasswordValid) {
      throw new DomainException(
        HttpStatus.UNAUTHORIZED,
        ERROR_CODES.USER_INCORRECT_PASSWORD,
        "Current password is incorrect"
      );
    }

    const newPasswordHash = await bcrypt.hash(dto.newPassword, SALT_ROUNDS);

    await this.usersRepository.update(id, { passwordHash: newPasswordHash });
    this.logger.log(`User changed password: ${user.email} (id: ${id})`);
  }
}
