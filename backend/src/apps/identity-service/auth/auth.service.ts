import crypto from "crypto";
import { Injectable, Logger, HttpStatus } from "@nestjs/common";
import { JwtService } from "@nestjs/jwt";
import bcrypt from "bcrypt";
import { UserResponseDto } from "../users/dto/user-response.dto.ts";
import { User } from "../users/user.entity.ts";
import { UsersService } from "../users/users.service.ts";
import { LoginDto } from "./dto/login.dto.ts";
import { EmailVerificationResponseDto } from "./dto/email-verification-response.dto.ts";
import type { SignUp } from "./schemas/auth.schema.ts";
import { JwtPayload } from "../../../libs/auth/jwt-payload.schema.ts";
import { Inject } from "@nestjs/common";
import type { ClientProxy } from "@nestjs/microservices";
import { ERROR_CODES, EVENTS, SUCCESS_CODES } from "../../../libs/contracts/index.ts";
import type { UserRegisteredEvent } from "../../../libs/contracts/index.ts";
import { EVENTS_CLIENT } from "../../../libs/messaging/tokens.constant.ts";
import { DomainException } from "../../../libs/errors/index.ts";

@Injectable()
export class AuthService {
  private readonly logger = new Logger(AuthService.name);

  constructor(
    private readonly usersService: UsersService,
    private readonly jwtService: JwtService,
    @Inject(EVENTS_CLIENT)
    private readonly events: ClientProxy
  ) {}

  async register(dto: SignUp): Promise<{ token: string; user: UserResponseDto }> {
    const rawToken = crypto.randomBytes(32).toString("hex");
    const expiresAt = new Date(Date.now() + 30 * 60 * 1000);

    const user = await this.usersService.create({
      email: dto.email,
      password: dto.password,
      name: dto.name,
      surname: dto.surname,
      gender: dto.gender,
      locale: dto.locale,
      isEmailVerified: false,
      verificationToken: rawToken,
      verificationTokenExpiresAt: expiresAt,
    });

    const token = this.generateToken(user);

    const event: UserRegisteredEvent = {
      userId: user.id,
      email: user.email,
      name: user.name,
      locale: user.locale,
      verificationToken: rawToken,
    };

    try {
      this.events.emit(EVENTS.userRegistered, event);
    } catch (error) {
      this.logger.error(`Failed to publish user.registered for ${user.email}: ${String(error)}`);
    }

    this.logger.log(`User registered: ${user.email} (id: ${user.id})`);

    return { token, user: UserResponseDto.fromEntity(user) };
  }

  async validateVerificationToken(token: string): Promise<User> {
    if (!token || typeof token !== "string" || token.trim() === "") {
      throw new DomainException(
        HttpStatus.BAD_REQUEST,
        ERROR_CODES.AUTH_INVALID_VERIFICATION_TOKEN,
        "Invalid or expired verification token"
      );
    }

    const user = await this.usersService.findByVerificationToken(token);
    if (!user) {
      throw new DomainException(
        HttpStatus.BAD_REQUEST,
        ERROR_CODES.AUTH_INVALID_VERIFICATION_TOKEN,
        "Invalid or expired verification token"
      );
    }

    if (user.verificationTokenExpiresAt && user.verificationTokenExpiresAt < new Date()) {
      await this.usersService.updateVerificationStatus(user.id, {
        verificationToken: null,
        verificationTokenExpiresAt: null,
      });
      throw new DomainException(
        HttpStatus.BAD_REQUEST,
        ERROR_CODES.AUTH_INVALID_VERIFICATION_TOKEN,
        "Invalid or expired verification token"
      );
    }

    return user;
  }

  async verifyEmailAccept(token: string): Promise<EmailVerificationResponseDto> {
    const user = await this.validateVerificationToken(token);

    await this.usersService.updateVerificationStatus(user.id, {
      isEmailVerified: true,
      verificationToken: null,
      verificationTokenExpiresAt: null,
    });

    this.logger.log(`User email verified: ${user.email} (id: ${user.id})`);

    return new EmailVerificationResponseDto(
      SUCCESS_CODES.EMAIL_VERIFIED,
      "Email successfully verified"
    );
  }

  async verifyEmailDecline(token: string): Promise<EmailVerificationResponseDto> {
    const user = await this.validateVerificationToken(token);

    await this.usersService.updateVerificationStatus(user.id, {
      isEmailVerified: false,
      verificationToken: null,
      verificationTokenExpiresAt: null,
    });

    return new EmailVerificationResponseDto(
      SUCCESS_CODES.EMAIL_VERIFICATION_DECLINED,
      "Email verification request declined"
    );
  }

  async login(dto: LoginDto): Promise<{ token: string; user: UserResponseDto }> {
    const user = await this.usersService.findByEmail(dto.email);
    if (!user) {
      throw new DomainException(
        HttpStatus.UNAUTHORIZED,
        ERROR_CODES.AUTH_INVALID_CREDENTIALS,
        "Invalid email or password"
      );
    }

    const isPasswordValid = await bcrypt.compare(dto.password, user.passwordHash);
    if (!isPasswordValid) {
      throw new DomainException(
        HttpStatus.UNAUTHORIZED,
        ERROR_CODES.AUTH_INVALID_CREDENTIALS,
        "Invalid email or password"
      );
    }

    const token = this.generateToken(user);
    this.logger.log(`User logged in: ${user.email} (id: ${user.id})`);
    return { token, user: UserResponseDto.fromEntity(user) };
  }

  async getProfile(userId: string): Promise<UserResponseDto> {
    return this.usersService.findById(userId);
  }

  private generateToken(user: User): string {
    const payload: JwtPayload = {
      sub: user.id,
      email: user.email,
      role: user.role,
      isEmailVerified: user.isEmailVerified,
    };
    return this.jwtService.sign(payload);
  }
}
