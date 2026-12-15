import { CanActivate, ExecutionContext, Injectable, Logger, HttpStatus } from "@nestjs/common";
import { Reflector } from "@nestjs/core";
import { JwtService } from "@nestjs/jwt";
import { COOKIE_NAME, IS_PUBLIC_KEY } from "../auth.constant.ts";
import { jwtPayloadSchema, type JwtPayload } from "../jwt-payload.schema.ts";
import { DomainException } from "../../errors/index.ts";
import { ERROR_CODES } from "../../contracts/error-codes.constant.ts";

interface AppRequest {
  headers: { authorization?: string };
  cookies?: Record<string, string>;
  user?: JwtPayload;
}

@Injectable()
export class JwtAuthGuard implements CanActivate {
  private readonly logger = new Logger(JwtAuthGuard.name);

  constructor(
    private readonly jwtService: JwtService,
    private readonly reflector: Reflector
  ) {}

  async canActivate(context: ExecutionContext): Promise<boolean> {
    const isPublic = this.reflector.getAllAndOverride<boolean>(IS_PUBLIC_KEY, [
      context.getHandler(),
      context.getClass(),
    ]);

    if (isPublic) {
      return true;
    }

    const request = context.switchToHttp().getRequest<AppRequest>();
    const candidates = this.extractTokens(request);

    if (candidates.length === 0) {
      throw new DomainException(
        HttpStatus.UNAUTHORIZED,
        ERROR_CODES.AUTH_TOKEN_MISSING,
        "Missing authentication token"
      );
    }

    const claims = await this.verifyFirstValid(candidates);

    if (!claims) {
      throw new DomainException(
        HttpStatus.UNAUTHORIZED,
        ERROR_CODES.AUTH_TOKEN_INVALID,
        "Invalid or expired token"
      );
    }

    const parsed = jwtPayloadSchema.safeParse(claims);

    if (!parsed.success) {
      const fields = parsed.error.issues.map((issue) => issue.path.join(".")).join(", ");
      this.logger.warn(`Rejected a token whose claims do not match the expected shape: ${fields}`);
      throw new DomainException(
        HttpStatus.UNAUTHORIZED,
        ERROR_CODES.AUTH_TOKEN_INVALID,
        "Token claims are not recognised"
      );
    }

    request.user = parsed.data;

    return true;
  }

  private async verifyFirstValid(tokens: string[]): Promise<object | undefined> {
    for (const token of tokens) {
      try {
        return await this.jwtService.verifyAsync<object>(token);
      } catch {
        continue;
      }
    }
    return undefined;
  }

  private extractTokens(request: AppRequest): string[] {
    return [this.extractTokenFromCookie(request), this.extractTokenFromHeader(request)].filter(
      (token): token is string => Boolean(token)
    );
  }

  private extractTokenFromCookie(request: AppRequest): string | undefined {
    return request.cookies?.[COOKIE_NAME];
  }

  private extractTokenFromHeader(request: AppRequest): string | undefined {
    const [type, token] = request.headers.authorization?.split(" ") ?? [];
    return type === "Bearer" ? token : undefined;
  }
}
