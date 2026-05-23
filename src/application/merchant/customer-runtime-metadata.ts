export type MerchantCustomerLifecycleState =
  | "REGISTERED"
  | "PROVISIONED"
  | "ACTIVE"
  | "SUSPENDED"
  | "DELETED";

export interface MerchantCustomerRuntimeMetadata {
  source?: string;
  mobileAppUserId?: string;
  mobilePasswordResetAt?: string | null;
  userType?: string;
  lifecycleState?: MerchantCustomerLifecycleState;
  refId1?: string | null;
  refId2?: string | null;
  pointsBalance?: number | null;
  totalPointsEarned?: number | null;
  totalPointsRedeemed?: number | null;
  lastActivityAt?: string | null;
  walletImportedAt?: string | null;
  walletAssetCode?: string | null;
  walletPublicKey?: string | null;
  derivationPath?: string | null;
  importBatchId?: string | null;
  importFileName?: string | null;
}

export const parseMerchantCustomerMetadata = (
  metadataJson: string | null,
): MerchantCustomerRuntimeMetadata => {
  if (!metadataJson) {
    return {};
  }

  try {
    const parsed = JSON.parse(metadataJson) as MerchantCustomerRuntimeMetadata;
    return parsed && typeof parsed === "object" ? parsed : {};
  } catch {
    return {};
  }
};

export const stringifyMerchantCustomerMetadata = (
  metadata: MerchantCustomerRuntimeMetadata,
) => JSON.stringify(metadata);

export const mergeMerchantCustomerMetadata = (
  metadataJson: string | null,
  patch: MerchantCustomerRuntimeMetadata,
) =>
  stringifyMerchantCustomerMetadata({
    ...parseMerchantCustomerMetadata(metadataJson),
    ...patch,
  });

export const getMerchantCustomerLifecycleState = (
  metadataJson: string | null,
  customerStatus: "ACTIVE" | "SUSPENDED" | "DELETED",
  walletExists: boolean,
): MerchantCustomerLifecycleState => {
  if (customerStatus === "DELETED") {
    return "DELETED";
  }

  if (customerStatus === "SUSPENDED") {
    return "SUSPENDED";
  }

  const metadata = parseMerchantCustomerMetadata(metadataJson);
  if (metadata.lifecycleState) {
    return metadata.lifecycleState;
  }

  return walletExists ? "ACTIVE" : "REGISTERED";
};
