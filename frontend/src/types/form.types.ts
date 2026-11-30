import type { Ref, ShallowRef } from "vue";

export type FormErrors<TField extends string> = Partial<Record<TField, string>>;

export type FieldErrors = Record<string, string[]>;

export interface ServerFormErrors<TField extends string> {
  fieldErrors: ShallowRef<FormErrors<TField>>;
  formError: Ref<string | null>;
  clear: () => void;
  setFieldError: (field: TField, message: string) => void;
  apply: (error: unknown, statusMessages?: Partial<Record<number, string>>) => void;
}
