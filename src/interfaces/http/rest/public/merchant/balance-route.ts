import type { FastifyInstance } from "fastify";
import { GetMerchantBalance } from "../../../../../application/merchant/get-merchant-balance.js";
import { authenticateMerchantClusterEmployee } from "../merchant-cluster-auth.js";

export const merchantBalanceResponseSchema = {
  type: "object",
  required: ["success", "data"],
  properties: {
    success: { type: "boolean" },
    data: {
      type: "object",
      required: ["merchant", "wallet"],
      properties: {
        merchant: {
          type: "object",
          required: ["merchantId", "name", "assetCode", "network"],
          properties: {
            merchantId: { type: "string" },
            name: { type: "string" },
            assetCode: { type: "string" },
            network: { type: "string" },
          },
        },
        wallet: {
          type: "object",
          required: [
            "pointName",
            "assetCode",
            "totalSupply",
            "issuerPublicKey",
            "distributorPublicKey",
            "network",
            "horizonUrl",
            "balance",
            "balanceSource",
          ],
          properties: {
            pointName: { type: "string" },
            assetCode: { type: "string" },
            totalSupply: { type: "number" },
            issuerPublicKey: { type: "string" },
            distributorPublicKey: { type: "string" },
            network: { type: "string" },
            horizonUrl: { type: "string" },
            balance: { type: "string" },
            balanceSource: { type: "string", enum: ["STELLAR"] },
          },
        },
      },
    },
  },
} as const;

export const registerMerchantBalanceRoutes = (app: FastifyInstance) => {
  const getMerchantBalance = new GetMerchantBalance();

  app.get(
    "/api/v1/merchant/balance",
    {
      schema: {
        tags: ["Public"],
        summary: "Get merchant wallet balance",
        security: [{ merchantEmployeeBearerAuth: [] }],
        response: {
          200: merchantBalanceResponseSchema,
        },
      },
    },
    async (request) => {
      const { merchant } = await authenticateMerchantClusterEmployee(request);
      return getMerchantBalance.execute(merchant);
    },
  );
};
