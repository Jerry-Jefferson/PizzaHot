import type { Ref, ShallowRef } from "vue";

export type FormErrors<TField extends string> = Partial<Record<TField, string>>;

export type ErrorParams = Record<string, string | number>;

export interface ValidationIssue {
  code: string;
  params?: ErrorParams;
  message: string;
}

export type FieldErrors = Record<string, ValidationIssue[]>;

export interface ServerFormErrors<TField extends string> {
  fieldErrors: ShallowRef<FormErrors<TField>>;
  formError: Ref<string | null>;
  clear: () => void;
  setFieldError: (field: TField, message: string) => void;
  apply: (error: unknown) => void;
}
