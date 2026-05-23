import type { FastifyRequest } from "fastify";
import { AppError } from "../../../../core/errors.js";
import { authenticateMerchantEmployee } from "./merchant-employee-auth.js";
import {
  authenticateMerchant,
  merchantApiKeyHeaderName,
} from "./merchant-auth.js";

const invalidMerchantClusterAuthorization = () =>
  new AppError({
    code: "UNAUTHORIZED",
    message: `Valid merchant API key required in ${merchantApiKeyHeaderName}`,
    statusCode: 401,
  });

export const authenticateMerchantClusterEmployee = async (
  request: FastifyRequest,
) => {
  const [apiKeyMerchant, authenticatedEmployee] = await Promise.all([
    authenticateMerchant(request).catch(() => null),
    authenticateMerchantEmployee(request),
  ]);

  if (!apiKeyMerchant) {
    throw invalidMerchantClusterAuthorization();
  }

  if (apiKeyMerchant.id !== authenticatedEmployee.merchant.id) {
    throw invalidMerchantClusterAuthorization();
  }

  return {
    merchant: authenticatedEmployee.merchant,
    employee: authenticatedEmployee.employee,
    session: authenticatedEmployee.session,
  };
};
