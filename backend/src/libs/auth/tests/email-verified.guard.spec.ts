import { jest, describe, it, expect, beforeEach } from "@jest/globals";
import { ExecutionContext, HttpStatus } from "@nestjs/common";
import { EmailVerifiedGuard } from "../guards/email-verified.guard.ts";
import type { RpcSender } from "../../messaging/message-client.types.ts";
import { createHttpExecutionContext } from "../../mocks/http-context.mock.ts";
import { of } from "rxjs";
import type { JwtPayload } from "../jwt-payload.schema.ts";
import { Role } from "../auth.constant.ts";
import { RPC } from "../../contracts/index.ts";
import { ERROR_CODES } from "../../contracts/error-codes.constant.ts";
import { domainError } from "../../mocks/domain-error.mock.ts";

describe("EmailVerifiedGuard", () => {
  let guard: EmailVerifiedGuard;
  let mockIdentityClient: { send: jest.Mock<RpcSender["send"]> };

  const createMockContext = (user?: JwtPayload): ExecutionContext =>
    createHttpExecutionContext({ user }, {});

  beforeEach(() => {
    mockIdentityClient = { send: jest.fn<RpcSender["send"]>() };
    guard = new EmailVerifiedGuard(mockIdentityClient);
  });

  it("should reject with a forbidden code if user isn't authenticated", async () => {
    const context = createMockContext(undefined);
    await expect(guard.canActivate(context)).rejects.toMatchObject(
      domainError(HttpStatus.FORBIDDEN, ERROR_CODES.AUTH_NOT_AUTHENTICATED)
    );
  });

  it("should allow access immediately if user.isEmailVerified is true in token", async () => {
    const user: JwtPayload = {
      sub: "user-123",
      email: "test@example.com",
      role: Role.USER,
      isEmailVerified: true,
    };
    const context = createMockContext(user);

    const result = await guard.canActivate(context);
    expect(result).toBe(true);
    expect(mockIdentityClient.send).not.toHaveBeenCalled();
  });

  it("should check database and allow access if token is false but user is verified in DB", async () => {
    const user: JwtPayload = {
      sub: "user-123",
      email: "test@example.com",
      role: Role.USER,
      isEmailVerified: false,
    };
    const context = createMockContext(user);

    mockIdentityClient.send.mockReturnValue(
      of({
        id: "user-123",
        isEmailVerified: true,
      })
    );

    const result = await guard.canActivate(context);
    expect(result).toBe(true);
    expect(user.isEmailVerified).toBe(true);
    expect(mockIdentityClient.send).toHaveBeenCalledWith(RPC.identity.findById, {
      id: "user-123",
    });
  });

  it("should reject with a forbidden code if user is not verified in DB either", async () => {
    const user: JwtPayload = {
      sub: "user-123",
      email: "test@example.com",
      role: Role.USER,
      isEmailVerified: false,
    };
    const context = createMockContext(user);

    mockIdentityClient.send.mockReturnValue(
      of({
        id: "user-123",
        isEmailVerified: false,
      })
    );

    await expect(guard.canActivate(context)).rejects.toMatchObject(
      domainError(HttpStatus.FORBIDDEN, ERROR_CODES.AUTH_EMAIL_NOT_VERIFIED)
    );
  });
});
