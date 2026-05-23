import type { FastifyRequest } from "fastify";
import { AppError } from "../../../../core/errors.js";
import type { Merchant } from "../../../../core/merchant/merchant.js";
import { PrismaMerchantRepository } from "../../../../infrastructure/persistence/prisma/merchant-prisma-repository.js";

const merchantRepository = new PrismaMerchantRepository();
export const merchantApiKeyHeaderName = "x-merchant-api-key";

const unauthorized = () =>
  new AppError({
    code: "UNAUTHORIZED",
    message: "Invalid merchant API key",
    statusCode: 401,
  });

const extractMerchantApiKeyHeader = (
  headerValue: string | string[] | undefined,
) => {
  if (typeof headerValue === "string") {
    return headerValue.trim() || null;
  }

  if (Array.isArray(headerValue)) {
    return headerValue[0]?.trim() || null;
  }

  return null;
};

export const resolveMerchantApiKeyFromRequest = (request: FastifyRequest) =>
  extractMerchantApiKeyHeader(request.headers[merchantApiKeyHeaderName]);

export const resolveMerchantFromRequest = async (
  request: FastifyRequest,
): Promise<Merchant | null> => {
  const apiKey = resolveMerchantApiKeyFromRequest(request);
  if (!apiKey) {
    return null;
  }

  return merchantRepository.findByApiKey(apiKey);
};

export const authenticateMerchant = async (
  request: FastifyRequest,
): Promise<Merchant> => {
  const merchant = await resolveMerchantFromRequest(request);
  if (!merchant) {
    throw unauthorized();
  }

  return merchant;
};
