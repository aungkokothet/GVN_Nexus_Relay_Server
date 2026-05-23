export type ErrorCode =
  | "UNKNOWN_ERROR"
  | "VALIDATION_ERROR"
  | "NOT_FOUND"
  | "UNAUTHORIZED"
  | "FORBIDDEN"
  | "INVALID_CREDENTIALS"
  | "MERCHANT_ALREADY_EXISTS"
  | "MERCHANT_NOT_FOUND"
  | "MERCHANT_INACTIVE"
  | "MERCHANT_EMPLOYEE_SUSPENDED"
  | "MERCHANT_CUSTOMER_SUSPENDED"
  | "MERCHANT_EMPLOYEE_ALREADY_EXISTS"
  | "MERCHANT_EMPLOYEE_NOT_FOUND"
  | "INVALID_ROLE"
  | "INVALID_STATUS_TRANSITION"
  | "WALLET_ALREADY_EXISTS"
  | "WALLET_NOT_ACTIVE"
  | "WALLET_SUSPENDED"
  | "WALLET_DELETED"
  | "INVALID_DESTINATION_ADDRESS"
  | "INVALID_TRANSACTION_AMOUNT"
  | "NETWORK_MISMATCH"
  | "STELLAR_REQUEST_FAILED"
  | "SECRET_KEY_NOT_FOUND";

export class AppError extends Error {
  public readonly code: ErrorCode;
  public readonly statusCode: number;
  public readonly details?: unknown;

  constructor(params: {
    code: ErrorCode;
    message: string;
    statusCode?: number;
    details?: unknown;
  }) {
    super(params.message);
    this.code = params.code;
    this.statusCode = params.statusCode ?? 400;
    this.details = params.details;
  }
}

export interface ResponseEnvelope<T> {
  success: boolean;
  data?: T;
  error?: {
    code: ErrorCode;
    message: string;
    details?: unknown;
  };
}

export const ok = <T>(data: T): ResponseEnvelope<T> => ({
  success: true,
  data,
});

export const fail = (error: {
  code: ErrorCode;
  message: string;
  details?: unknown;
}): ResponseEnvelope<never> => ({
  success: false,
  error,
});
