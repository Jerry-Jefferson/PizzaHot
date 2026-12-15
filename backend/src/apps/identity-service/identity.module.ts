import { Module } from "@nestjs/common";
import { ConfigModule } from "@nestjs/config";
import { TypeOrmModule } from "@nestjs/typeorm";
import { typeOrmConfig } from "../../libs/database/typeorm.config.ts";
import { SERVICE_SCHEMA } from "../../libs/database/schemas.constant.ts";
import { MessagingModule } from "../../libs/messaging/messaging.module.ts";
import { RmqLoggerService } from "../../libs/logging/rmq-logger.service.ts";
import { User } from "./users/user.entity.ts";
import { UsersModule } from "./users/users.module.ts";
import { AuthModule } from "./auth/auth.module.ts";
import { IdentityMessagesController } from "./identity.controller.ts";

@Module({
  imports: [
    ConfigModule.forRoot({ isGlobal: true }),
    TypeOrmModule.forRoot(typeOrmConfig(SERVICE_SCHEMA.identity, [User])),
    MessagingModule.register([]),
    UsersModule,
    AuthModule,
  ],
  controllers: [IdentityMessagesController],
  providers: [RmqLoggerService],
})
export class IdentityServiceModule {}
