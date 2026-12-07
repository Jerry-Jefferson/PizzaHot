import type { DatePickerValue } from "@/types/ui.types";

export function toSingleDate(value: DatePickerValue): Date | null {
  return value instanceof Date ? value : null;
}
