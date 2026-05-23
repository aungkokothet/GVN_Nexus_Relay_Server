import type { FastifyRequest } from "fastify";
import { AppError } from "../../../../core/errors.js";
import type { MobileAppUser } from "../../../../core/mobile-user/user.js";
import type { Merchant } from "../../../../core/merchant/merchant.js";
import { PrismaMerchantCustomerRepository } from "../../../../infrastructure/persistence/prisma/merchant-customer-prisma-repository.js";
import { PrismaMobileAppUserRepository } from "../../../../infrastructure/persistence/prisma/mobile-app-user-prisma-repository.js";
import { parseMobileAppUserSessionToken } from "./mobile-user-session.js";
import { authenticateMerchant, merchantApiKeyHeaderName } from "./merchant-auth.js";

const mobileUserRepository = new PrismaMobileAppUserRepository();
const merchantCustomerRepository = new PrismaMerchantCustomerRepository();

const invalidMerchantClusterAuthorization = () =>
  new AppError({
    code: "UNAUTHORIZED",
    message: `Valid merchant API key required in ${merchantApiKeyHeaderName}`,
    statusCode: 401,
  });

const extractBearerToken = (authorization?: string) => {
  if (!authorization?.startsWith("Bearer ")) {
    return null;
  }

  return authorization.slice("Bearer ".length).trim();
};

export interface AuthenticatedMobileUser {
  merchant: Merchant;
  user: MobileAppUser;
  session: {
    userId: string;
    phone: string;
  };
}

export const authenticateMobileUser = async (
  request: FastifyRequest,
): Promise<AuthenticatedMobileUser> => {
  const token = extractBearerToken(request.headers.authorization);

  if (!token) {
    throw new AppError({
      code: "UNAUTHORIZED",
      message: "Invalid mobile user session",
      statusCode: 401,
    });
  }

  const session = parseMobileAppUserSessionToken(token);
  const merchant = await authenticateMerchant(request).catch((error: unknown) => {
    if (error instanceof AppError && error.code === "UNAUTHORIZED") {
      throw invalidMerchantClusterAuthorization();
    }

    throw error;
  });
  const user = await mobileUserRepository.findById(session.sub);

  if (!user) {
    throw new AppError({
      code: "UNAUTHORIZED",
      message: "Invalid mobile user session",
      statusCode: 401,
    });
  }

  const merchantCustomer = await merchantCustomerRepository.findByMerchantAndInternalUserId(
    merchant.id,
    `${merchant.id}:${user.id}`,
  );

  if (!merchantCustomer) {
    throw invalidMerchantClusterAuthorization();
  }

  return {
    merchant,
    user,
    session: {
      userId: session.sub,
      phone: session.phone,
    },
  };
};
