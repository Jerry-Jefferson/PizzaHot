import { Module } from "@nestjs/common";
import { ConfigModule } from "@nestjs/config";
import { ScheduleModule } from "@nestjs/schedule";
import { TypeOrmModule } from "@nestjs/typeorm";
import { typeOrmConfig } from "../../libs/database/typeorm.config.ts";
import { SERVICE_SCHEMA } from "../../libs/database/schemas.constant.ts";
import { MessagingModule } from "../../libs/messaging/messaging.module.ts";
import { RmqLoggerService } from "../../libs/logging/rmq-logger.service.ts";
import { Pizza } from "./pizzas/pizza.entity.ts";
import { PizzaIngredient } from "./pizzas/pizza-ingredient.entity.ts";
import { Ingredient } from "./ingredients/ingredient.entity.ts";
import { PizzasModule } from "./pizzas/pizzas.module.ts";
import { IngredientsModule } from "./ingredients/ingredients.module.ts";
import { CatalogMessagesController } from "./catalog.controller.ts";
import { SeedService } from "./seed/seed.service.ts";

@Module({
  imports: [
    ConfigModule.forRoot({ isGlobal: true }),
    ScheduleModule.forRoot(),
    TypeOrmModule.forRoot(
      typeOrmConfig(SERVICE_SCHEMA.catalog, [Pizza, PizzaIngredient, Ingredient])
    ),
    MessagingModule.register([]),
    PizzasModule,
    IngredientsModule,
  ],
  controllers: [CatalogMessagesController],
  providers: [RmqLoggerService, SeedService],
})
export class CatalogServiceModule {}
