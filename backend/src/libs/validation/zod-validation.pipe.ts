import { PipeTransform } from "@nestjs/common";
import type { ZodType } from "zod";
import { ValidationException } from "../errors/index.ts";
import { groupValidationIssues } from "./validation-issue.ts";

export class ZodValidationPipe implements PipeTransform {
  constructor(private schema: ZodType) {}

  transform(value: unknown): unknown {
    const parsedValue = this.schema.safeParse(value, { reportInput: true });
    if (parsedValue.success) {
      return parsedValue.data;
    }

    const { formErrors, fieldErrors } = groupValidationIssues(parsedValue.error.issues);
    throw new ValidationException(formErrors, fieldErrors);
  }
}
