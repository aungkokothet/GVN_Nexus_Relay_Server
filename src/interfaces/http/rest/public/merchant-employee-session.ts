import { createHmac, timingSafeEqual } from "node:crypto";
import { AppError } from "../../../../core/errors.js";
import type { MerchantEmployeeRole } from "../../../../core/merchant/employee.js";

const sessionLifetimeSeconds = 60 * 60 * 12;

interface MerchantEmployeeSessionTokenPayload {
  sub: string;
  merchantId: string;
  internalEmployeeId: string;
  role: MerchantEmployeeRole;
  status: "ACTIVE" | "SUSPENDED" | "DELETED";
  exp: number;
}

const encodeBase64Url = (value: string) =>
  Buffer.from(value, "utf8").toString("base64url");

const decodeBase64Url = (value: string) =>
  Buffer.from(value, "base64url").toString("utf8");

const getSessionSecret = () =>
  process.env.MERCHANT_SESSION_SECRET ??
  process.env.ADMIN_PASSWORD ??
  "merchant-runtime-dev-secret";

const sign = (payload: string) =>
  createHmac("sha256", getSessionSecret()).update(payload).digest("base64url");

export const createMerchantEmployeeSessionToken = (input: {
  employeeId: string;
  merchantId: string;
  internalEmployeeId: string;
  role: MerchantEmployeeRole;
  status: "ACTIVE" | "SUSPENDED" | "DELETED";
}) => {
  const payload: MerchantEmployeeSessionTokenPayload = {
    sub: input.employeeId,
    merchantId: input.merchantId,
    internalEmployeeId: input.internalEmployeeId,
    role: input.role,
    status: input.status,
    exp: Math.floor(Date.now() / 1000) + sessionLifetimeSeconds,
  };

  const encodedPayload = encodeBase64Url(JSON.stringify(payload));
  const signature = sign(encodedPayload);

  return `${encodedPayload}.${signature}`;
};

export const parseMerchantEmployeeSessionToken = (
  token: string,
): MerchantEmployeeSessionTokenPayload => {
  const [encodedPayload, providedSignature] = token.split(".");

  if (!encodedPayload || !providedSignature) {
    throw new AppError({
      code: "UNAUTHORIZED",
      message: "Invalid merchant employee session",
      statusCode: 401,
    });
  }

  const expectedSignature = sign(encodedPayload);
  const providedBuffer = Buffer.from(providedSignature, "utf8");
  const expectedBuffer = Buffer.from(expectedSignature, "utf8");

  if (
    providedBuffer.length !== expectedBuffer.length ||
    !timingSafeEqual(providedBuffer, expectedBuffer)
  ) {
    throw new AppError({
      code: "UNAUTHORIZED",
      message: "Invalid merchant employee session",
      statusCode: 401,
    });
  }

  const payload = JSON.parse(
    decodeBase64Url(encodedPayload),
  ) as MerchantEmployeeSessionTokenPayload;

  if (payload.exp <= Math.floor(Date.now() / 1000)) {
    throw new AppError({
      code: "UNAUTHORIZED",
      message: "Merchant employee session expired",
      statusCode: 401,
    });
  }

  return payload;
};
