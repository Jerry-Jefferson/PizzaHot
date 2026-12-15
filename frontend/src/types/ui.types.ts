export type StatusTone =
  "success" | "warning" | "info" | "processing" | "danger" | "primary" | "neutral";

export type ComponentSize = "sm" | "md" | "lg";

export type AvatarSize = ComponentSize | "xl";

export type DatePickerValue = Date | Date[] | (Date | null)[] | null | undefined;
