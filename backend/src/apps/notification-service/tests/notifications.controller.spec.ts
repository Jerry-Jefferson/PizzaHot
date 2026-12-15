import { jest, describe, it, expect, beforeEach } from "@jest/globals";
import type { RmqContext } from "@nestjs/microservices";
import { NotificationsMessagesController } from "../notifications.controller.ts";
import type { NotificationsService } from "../notifications.service.ts";
import type { SendNotificationParams } from "../notification.types.ts";
import { NotificationType } from "../../../libs/contracts/index.ts";
import type { UserDeletedEvent, UserRegisteredEvent } from "../../../libs/contracts/index.ts";

function rmqContext(): { context: RmqContext; channel: { ack: jest.Mock; nack: jest.Mock } } {
  const channel = { ack: jest.fn(), nack: jest.fn() };
  return {
    channel,
    context: { getChannelRef: () => channel, getMessage: () => ({}) } as unknown as RmqContext,
  };
}

const userRegistered = (overrides: Partial<UserRegisteredEvent> = {}): UserRegisteredEvent => ({
  userId: "u1",
  email: "anna@example.com",
  name: "Anna",
  locale: "de",
  verificationToken: "token-1",
  ...overrides,
});

const userDeleted = (overrides: Partial<UserDeletedEvent> = {}): UserDeletedEvent => ({
  userId: "u1",
  email: "anna@example.com",
  name: null,
  locale: "de",
  ...overrides,
});

describe("NotificationsMessagesController", () => {
  let notifications: { send: jest.Mock<(params: SendNotificationParams) => Promise<void>> };
  let controller: NotificationsMessagesController;

  beforeEach(() => {
    notifications = { send: jest.fn<(params: SendNotificationParams) => Promise<void>>() };
    notifications.send.mockResolvedValue(undefined);
    controller = new NotificationsMessagesController(
      notifications as unknown as NotificationsService
    );
  });

  describe("onUserRegistered", () => {
    it("sends the welcome and verification emails in the user's locale", async () => {
      const { context, channel } = rmqContext();

      await controller.onUserRegistered(userRegistered(), context);

      expect(notifications.send.mock.calls.map(([params]) => params)).toEqual([
        {
          type: NotificationType.ACCOUNT_REGISTERED,
          recipient: "anna@example.com",
          locale: "de",
          data: { name: "Anna" },
        },
        {
          type: NotificationType.EMAIL_VERIFICATION,
          recipient: "anna@example.com",
          locale: "de",
          data: { name: "Anna", verificationToken: "token-1" },
        },
      ]);
      expect(channel.ack).toHaveBeenCalled();
    });
  });

  describe("onUserDeleted", () => {
    it("sends the deletion email in the user's locale", async () => {
      const { context, channel } = rmqContext();

      await controller.onUserDeleted(userDeleted(), context);

      expect(notifications.send).toHaveBeenCalledWith({
        type: NotificationType.ACCOUNT_DELETED,
        recipient: "anna@example.com",
        locale: "de",
        data: { name: null },
      });
      expect(channel.ack).toHaveBeenCalled();
    });

    it("nacks the event when sending fails", async () => {
      notifications.send.mockRejectedValue(new Error("smtp down"));
      const { context, channel } = rmqContext();

      await controller.onUserDeleted(userDeleted(), context);

      expect(channel.nack).toHaveBeenCalledWith({}, false, false);
    });
  });
});
