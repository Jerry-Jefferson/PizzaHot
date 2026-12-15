import {
  Controller,
  Get,
  Param,
  Post,
  Body,
  ParseUUIDPipe,
  Delete,
  Query,
  Patch,
  Put,
  UseInterceptors,
  UploadedFile,
  HttpCode,
  HttpStatus,
  Inject,
  Logger,
} from "@nestjs/common";
import { FileInterceptor } from "@nestjs/platform-express";
import { CatalogClient } from "../../clients/catalog.client.ts";

import { ZodValidationPipe } from "../../../../libs/validation/zod-validation.pipe.ts";
import {
  FILE_STORAGE,
  FileCategory,
  FileValidationPipe,
  fileMulterOptions,
} from "../../../../libs/upload/index.ts";
import type { IFileStorage } from "../../../../libs/upload/index.ts";
import { PaginatedResponseDto } from "../../../../libs/pagination/paginated-response.dto.ts";
import { CreatePizzaDto } from "../../../catalog-service/pizzas/dto/create-pizza.dto.ts";
import { UpdatePizzaDto } from "../../../catalog-service/pizzas/dto/update-pizza.dto.ts";
import { PizzaResponseDto } from "../../../catalog-service/pizzas/dto/pizza-response.dto.ts";
import {
  pizzaSchema,
  listPizzasQuerySchema,
  updatePizzaSchema,
} from "../../../catalog-service/pizzas/pizza.schema.ts";

import { ApiBearerAuth, ApiTags } from "@nestjs/swagger";
import {
  ApiAddPizza,
  ApiFindAllPizza,
  ApiFindOnePizza,
  ApiRemovePizza,
  ApiUpdatePizza,
  ApiUploadImagePizza,
} from "./pizzas.api-docs.ts";
import { Can } from "../../../../libs/auth/decorators/can.decorator.ts";
import { Permission } from "../../../../libs/auth/permission.constant.ts";
import { Public } from "../../../../libs/auth/decorators/public.decorator.ts";

@ApiTags("Pizzas")
@ApiBearerAuth()
@Controller("pizzas")
export class PizzasController {
  private readonly logger = new Logger(PizzasController.name);

  constructor(
    private readonly pizzasService: CatalogClient,
    @Inject(FILE_STORAGE)
    private readonly images: IFileStorage
  ) {}

  @Get()
  @Public()
  @ApiFindAllPizza()
  async findAll(
    @Query(new ZodValidationPipe(listPizzasQuerySchema))
    query: {
      page: number;
      limit: number;
      search?: string;
    }
  ): Promise<PaginatedResponseDto<PizzaResponseDto>> {
    return this.pizzasService.findAll(query.page, query.limit, query.search);
  }

  @Get(":id")
  @Public()
  @ApiFindOnePizza()
  async findOne(@Param("id", ParseUUIDPipe) id: string): Promise<PizzaResponseDto> {
    return this.pizzasService.findById(id);
  }

  @Post()
  @Can(Permission.PIZZA_WRITE)
  @ApiAddPizza()
  async addPizza(
    @Body(new ZodValidationPipe(pizzaSchema)) dto: CreatePizzaDto
  ): Promise<PizzaResponseDto> {
    return this.pizzasService.create(dto);
  }

  @Put(":id")
  @Can(Permission.PIZZA_WRITE)
  @ApiUpdatePizza()
  async update(
    @Param("id", ParseUUIDPipe) id: string,
    @Body(new ZodValidationPipe(updatePizzaSchema)) dto: UpdatePizzaDto
  ): Promise<PizzaResponseDto> {
    return this.pizzasService.update(id, dto);
  }

  @Patch(":id/image")
  @Can(Permission.PIZZA_WRITE)
  @UseInterceptors(FileInterceptor("image", fileMulterOptions(FileCategory.PIZZAS)))
  @ApiUploadImagePizza()
  async uploadImage(
    @Param("id", ParseUUIDPipe) id: string,
    @UploadedFile(new FileValidationPipe(FileCategory.PIZZAS)) image: Express.Multer.File
  ): Promise<PizzaResponseDto> {
    const imagePath = await this.images.save(FileCategory.PIZZAS, image);
    try {
      return await this.pizzasService.setImagePath(id, imagePath);
    } catch (error) {
      this.logger.warn(
        `Setting image ${imagePath} on pizza ${id} failed, the object may be orphaned: ${String(error)}`
      );
      throw error;
    }
  }

  @Delete(":id")
  @HttpCode(HttpStatus.NO_CONTENT)
  @Can(Permission.PIZZA_DELETE)
  @ApiRemovePizza()
  async remove(@Param("id", ParseUUIDPipe) id: string): Promise<void> {
    await this.pizzasService.remove(id);
  }
}
