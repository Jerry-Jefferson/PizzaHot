import {
  CanActivate,
  type ExecutionContext,
  Inject,
  Injectable,
  Logger,
  HttpStatus,
} from "@nestjs/common";
import type { RpcSender } from "../../messaging/message-client.types.ts";
import { IDENTITY_CLIENT } from "../../messaging/tokens.constant.ts";
import { RPC } from "../../contracts/patterns.constant.ts";
import { rpc } from "../../messaging/rpc.util.ts";
import { JwtPayload } from "../jwt-payload.schema.ts";
import { DomainException } from "../../errors/index.ts";
import { ERROR_CODES } from "../../contracts/error-codes.constant.ts";

@Injectable()
export class EmailVerifiedGuard implements CanActivate {
  private readonly logger = new Logger(EmailVerifiedGuard.name);

  constructor(
    @Inject(IDENTITY_CLIENT)
    private readonly identityClient: RpcSender
  ) {}

  async canActivate(context: ExecutionContext): Promise<boolean> {
    const request = context.switchToHttp().getRequest<{ user?: JwtPayload }>();

    const user = request.user;

    if (!user) {
      throw new DomainException(
        HttpStatus.FORBIDDEN,
        ERROR_CODES.AUTH_NOT_AUTHENTICATED,
        "User is not authenticated"
      );
    }

    if (user.isEmailVerified) {
      return true;
    }

    if (user.sub) {
      try {
        const dbUser = await rpc<{ isEmailVerified?: boolean } | null>(
          this.identityClient,
          RPC.identity.findById,
          { id: user.sub }
        );

        if (dbUser?.isEmailVerified) {
          user.isEmailVerified = true;
          return true;
        }
      } catch (error) {
        this.logger.error(
          `Failed to check email verification for user ${user.sub}`,
          error instanceof Error ? error.stack : String(error)
        );
      }
    }

    throw new DomainException(
      HttpStatus.FORBIDDEN,
      ERROR_CODES.AUTH_EMAIL_NOT_VERIFIED,
      "Email is not verified. Please verify your email first."
    );
  }
}
