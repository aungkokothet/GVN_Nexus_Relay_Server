import { z } from "zod";
import { ok, type ResponseEnvelope } from "../../core/errors.js";
import type { RegisteredMerchantCustomer } from "../../core/merchant/customer.js";
import { buildMerchantInternalUserId, type Merchant } from "../../core/merchant/merchant.js";
import type {
  MerchantCustomerRepository,
  WalletLookup,
} from "../../core/merchant/ports.js";

const registerCustomerSchema = z.object({
  externalCustomerId: z.string().min(1),
  displayName: z.string().min(1).nullable().optional(),
  phoneNumber: z.string().min(1).nullable().optional(),
  email: z.string().email().nullable().optional(),
  metadata: z.record(z.unknown()).nullable().optional(),
});

export type RegisterMerchantCustomerInput = z.infer<typeof registerCustomerSchema>;

export class RegisterMerchantCustomer {
  constructor(
    private readonly merchantCustomerRepository: MerchantCustomerRepository,
    private readonly walletLookup: WalletLookup,
  ) {}

  async execute(
    merchant: Merchant,
    input: RegisterMerchantCustomerInput,
  ): Promise<ResponseEnvelope<RegisteredMerchantCustomer>> {
    const internalUserId = buildMerchantInternalUserId(
      merchant.id,
      input.externalCustomerId,
    );

    const customer = await this.merchantCustomerRepository.upsert({
      merchantId: merchant.id,
      externalCustomerId: input.externalCustomerId,
      internalUserId,
      displayName: input.displayName ?? null,
      phoneNumber: input.phoneNumber ?? null,
      email: input.email ?? null,
      metadataJson: input.metadata ? JSON.stringify(input.metadata) : null,
    });

    const wallet = await this.walletLookup.findByUserId(internalUserId);

    return ok({
      customerId: customer.id,
      merchantId: customer.merchantId,
      externalCustomerId: customer.externalCustomerId,
      internalUserId: customer.internalUserId,
      status: customer.status,
      displayName: customer.displayName,
      phoneNumber: customer.phoneNumber,
      email: customer.email,
      wallet: wallet
        ? {
            exists: true,
            walletId: wallet.walletId,
            publicKey: wallet.publicKey,
            status: wallet.status,
            network: wallet.network,
          }
        : {
            exists: false,
            walletId: null,
            publicKey: null,
            status: null,
            network: null,
          },
    });
  }
}

export const parseRegisterMerchantCustomerInput = (input: unknown) =>
  registerCustomerSchema.parse(input);
