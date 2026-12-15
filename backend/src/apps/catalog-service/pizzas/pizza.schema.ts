import { z } from "zod";
import { VALIDATION_ISSUE_CODES } from "../../../libs/contracts/index.ts";
import { paginationSchema } from "../../../libs/pagination/pagination.schema.ts";

export const pizzaSchema = z.object({
  name: z.string({ error: "Name must be a string" }).min(1, { message: "Name cannot be empty" }),
  description: z
    .string({ error: "Description must be a string" })
    .min(1, { message: "Description cannot be empty" }),
  price: z.coerce
    .number({ error: "Price must be a number" })
    .positive({ message: "Price must be positive" }),
  ingredientIds: z
    .array(z.uuid())
    .refine((ids) => new Set(ids).size === ids.length, {
      message: "Duplicate ingredient IDs are not allowed",
      params: { code: VALIDATION_ISSUE_CODES.duplicateIngredients },
    })
    .optional(),
});

export const updatePizzaSchema = z.object({
  name: z.string({ error: "Name must be a string" }).min(1, { message: "Name cannot be empty" }),
  description: z
    .string({ error: "Description must be a string" })
    .min(1, { message: "Description cannot be empty" }),
  price: z.coerce
    .number({ error: "Price must be a number" })
    .positive({ message: "Price must be positive" }),
  ingredientIds: z
    .array(z.uuid())
    .refine((ids) => new Set(ids).size === ids.length, {
      message: "Duplicate ingredient IDs are not allowed",
      params: { code: VALIDATION_ISSUE_CODES.duplicateIngredients },
    })
    .default([]),
});

export const listPizzasQuerySchema = paginationSchema.extend({
  search: z.string({ error: "Search must be a string" }).optional(),
});
