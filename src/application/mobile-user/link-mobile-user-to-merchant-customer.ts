import { buildMerchantInternalUserId, type Merchant } from "../../core/merchant/merchant.js";
import type { MerchantCustomerRepository } from "../../core/merchant/ports.js";

export interface MerchantLinkedMobileUser {
  id: string;
  firstName: string;
  lastName: string;
  email: string | null;
  phone: string;
  userType: string;
}

const buildDisplayName = (user: MerchantLinkedMobileUser) =>
  `${user.firstName} ${user.lastName}`.trim() || null;

export class LinkMobileUserToMerchantCustomer {
  constructor(
    private readonly merchantCustomerRepository: MerchantCustomerRepository,
  ) {}

  async execute(merchant: Merchant, user: MerchantLinkedMobileUser) {
    return this.merchantCustomerRepository.upsert({
      merchantId: merchant.id,
      externalCustomerId: user.id,
      internalUserId: buildMerchantInternalUserId(merchant.id, user.id),
      displayName: buildDisplayName(user),
      phoneNumber: user.phone,
      email: user.email,
      metadataJson: JSON.stringify({
        source: "customer-mobile-app",
        mobileAppUserId: user.id,
        userType: user.userType,
      }),
    });
  }
}
