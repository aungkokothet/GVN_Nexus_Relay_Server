import type { FastifyRequest } from "fastify";
import { AppError } from "../../../../core/errors.js";
import type { MerchantEmployee } from "../../../../core/merchant/employee.js";
import type { Merchant } from "../../../../core/merchant/merchant.js";
import { PrismaMerchantEmployeeRepository } from "../../../../infrastructure/persistence/prisma/merchant-employee-prisma-repository.js";
import { PrismaMerchantRepository } from "../../../../infrastructure/persistence/prisma/merchant-prisma-repository.js";
import { parseMerchantEmployeeSessionToken } from "./merchant-employee-session.js";

const merchantRepository = new PrismaMerchantRepository();
const employeeRepository = new PrismaMerchantEmployeeRepository();

const unauthorized = (message = "Invalid merchant employee authorization") =>
  new AppError({
    code: "UNAUTHORIZED",
    message,
    statusCode: 401,
  });

const extractBearerToken = (authorization?: string) => {
  if (!authorization?.startsWith("Bearer ")) {
    return null;
  }

  return authorization.slice("Bearer ".length).trim();
};

export interface AuthenticatedMerchantEmployee {
  merchant: Merchant;
  employee: MerchantEmployee;
  session: {
    employeeId: string;
    merchantId: string;
    internalEmployeeId: string;
    role: MerchantEmployee["role"];
    status: MerchantEmployee["status"];
  };
}

export const authenticateMerchantEmployee = async (
  request: FastifyRequest,
): Promise<AuthenticatedMerchantEmployee> => {
  const token = extractBearerToken(request.headers.authorization);
  if (!token) {
    throw unauthorized();
  }

  const session = parseMerchantEmployeeSessionToken(token);
  const merchant = await merchantRepository.findById(session.merchantId);
  const employee = await employeeRepository.findById(session.sub);

  if (!merchant || !employee || employee.merchantId !== merchant.id) {
    throw unauthorized();
  }

  if (merchant.status !== "ACTIVE") {
    throw new AppError({
      code: "MERCHANT_INACTIVE",
      message: "Merchant is not active.",
      statusCode: 403,
    });
  }

  if (employee.status !== "ACTIVE") {
    throw new AppError({
      code: "MERCHANT_EMPLOYEE_SUSPENDED",
      message: "Merchant employee is not active.",
      statusCode: 403,
    });
  }

  return {
    merchant,
    employee,
    session: {
      employeeId: session.sub,
      merchantId: session.merchantId,
      internalEmployeeId: session.internalEmployeeId,
      role: session.role,
      status: session.status,
    },
  };
};
