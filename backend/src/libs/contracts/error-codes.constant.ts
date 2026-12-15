export const ERROR_CODES = {
  BAD_REQUEST: "BAD_REQUEST",
  UNAUTHORIZED: "UNAUTHORIZED",
  FORBIDDEN: "FORBIDDEN",
  NOT_FOUND: "NOT_FOUND",
  CONFLICT: "CONFLICT",
  PAYLOAD_TOO_LARGE: "PAYLOAD_TOO_LARGE",
  TOO_MANY_REQUESTS: "TOO_MANY_REQUESTS",
  INTERNAL_ERROR: "INTERNAL_ERROR",
  UPSTREAM_TIMEOUT: "UPSTREAM_TIMEOUT",
  UPSTREAM_UNAVAILABLE: "UPSTREAM_UNAVAILABLE",
  VALIDATION_FAILED: "VALIDATION_FAILED",

  AUTH_INVALID_CREDENTIALS: "AUTH_INVALID_CREDENTIALS",
  AUTH_EMAIL_NOT_VERIFIED: "AUTH_EMAIL_NOT_VERIFIED",
  AUTH_INVALID_VERIFICATION_TOKEN: "AUTH_INVALID_VERIFICATION_TOKEN",
  AUTH_TOKEN_MISSING: "AUTH_TOKEN_MISSING",
  AUTH_TOKEN_INVALID: "AUTH_TOKEN_INVALID",
  AUTH_NOT_AUTHENTICATED: "AUTH_NOT_AUTHENTICATED",
  AUTH_INSUFFICIENT_PERMISSIONS: "AUTH_INSUFFICIENT_PERMISSIONS",

  USER_EMAIL_TAKEN: "USER_EMAIL_TAKEN",
  USER_NOT_FOUND: "USER_NOT_FOUND",
  USER_OWN_ROLE_CHANGE: "USER_OWN_ROLE_CHANGE",
  USER_LAST_ADMIN: "USER_LAST_ADMIN",
  USER_INCORRECT_PASSWORD: "USER_INCORRECT_PASSWORD",

  PIZZA_NOT_FOUND: "PIZZA_NOT_FOUND",
  PIZZA_NAME_TAKEN: "PIZZA_NAME_TAKEN",
  PIZZA_UNAVAILABLE: "PIZZA_UNAVAILABLE",
  PIZZA_DELETION_FAILED: "PIZZA_DELETION_FAILED",
  INGREDIENT_NOT_FOUND: "INGREDIENT_NOT_FOUND",
  INGREDIENT_NAME_TAKEN: "INGREDIENT_NAME_TAKEN",

  CART_NOT_FOUND: "CART_NOT_FOUND",
  CART_EMPTY: "CART_EMPTY",
  CART_ITEM_NOT_FOUND: "CART_ITEM_NOT_FOUND",
  CART_QUANTITY_LIMIT: "CART_QUANTITY_LIMIT",
  CART_PROMOCODE_LIMIT: "CART_PROMOCODE_LIMIT",
  CART_PROMOCODE_NOT_APPLIED: "CART_PROMOCODE_NOT_APPLIED",

  PROMOCODE_NOT_FOUND: "PROMOCODE_NOT_FOUND",
  PROMOCODE_CODE_TAKEN: "PROMOCODE_CODE_TAKEN",
  PROMOCODE_EXPIRED: "PROMOCODE_EXPIRED",
  PROMOCODE_ALREADY_USED: "PROMOCODE_ALREADY_USED",
  PROMOCODE_PERCENTAGE_LIMIT: "PROMOCODE_PERCENTAGE_LIMIT",

  ORDER_NOT_FOUND: "ORDER_NOT_FOUND",

  UPLOAD_FILE_REQUIRED: "UPLOAD_FILE_REQUIRED",
  UPLOAD_INVALID_FILE_TYPE: "UPLOAD_INVALID_FILE_TYPE",
} as const;

export type ErrorCode = (typeof ERROR_CODES)[keyof typeof ERROR_CODES];

export const SUCCESS_CODES = {
  EMAIL_VERIFIED: "EMAIL_VERIFIED",
  EMAIL_VERIFICATION_DECLINED: "EMAIL_VERIFICATION_DECLINED",
} as const;

export type SuccessCode = (typeof SUCCESS_CODES)[keyof typeof SUCCESS_CODES];

export const VALIDATION_ISSUE_CODES = {
  required: "validation.required",
  invalidType: "validation.invalidType",
  invalid: "validation.invalid",
  invalidFormat: "validation.invalidFormat",
  invalidOption: "validation.invalidOption",
  invalidDate: "validation.invalidDate",
  unrecognizedKeys: "validation.unrecognizedKeys",
  minLength: "validation.minLength",
  maxLength: "validation.maxLength",
  min: "validation.min",
  max: "validation.max",
  positive: "validation.positive",
  integer: "validation.integer",
  minItems: "validation.minItems",
  maxItems: "validation.maxItems",
  emailInvalid: "validation.emailInvalid",
  uuid: "validation.uuid",
  passwordsMismatch: "validation.passwordsMismatch",
  newPasswordUnchanged: "validation.newPasswordUnchanged",
  passwordTooLong: "validation.password.tooLong",
  passwordUppercase: "validation.password.uppercase",
  passwordLowercase: "validation.password.lowercase",
  passwordDigit: "validation.password.digit",
  passwordSpecial: "validation.password.special",
  personNamePattern: "validation.personNamePattern",
  addressRequired: "validation.addressRequired",
  percentageMax: "validation.percentageMax",
  expiryFuture: "validation.expiryFuture",
  duplicateIngredients: "validation.duplicateIngredients",
} as const;

export type ValidationIssueCode =
  (typeof VALIDATION_ISSUE_CODES)[keyof typeof VALIDATION_ISSUE_CODES];

export type ErrorParams = Record<string, string | number>;

export interface ValidationIssue {
  code: ValidationIssueCode;
  params?: ErrorParams;
  message: string;
}
