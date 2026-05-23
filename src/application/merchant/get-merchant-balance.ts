import { AppError, ok, type ResponseEnvelope } from "../../core/errors.js";
import type { Merchant } from "../../core/merchant/merchant.js";

interface MerchantWalletConfig {
  loyaltyProgram: {
    pointName: string;
    assetCode: string;
    totalSupply: number;
  };
  systemAccounts: {
    issuer: {
      publicKey: string;
    };
    distributor: {
      publicKey: string;
    };
  };
  network: {
    networkName: string;
    horizonUrl: string;
    nownodeApiKey: string;
  };
}

interface HorizonAccountBalance {
  balance: string;
  asset_type: string;
  asset_code?: string;
  asset_issuer?: string;
}

interface HorizonAccountResponse {
  balances?: HorizonAccountBalance[];
}

const parseMerchantWalletConfig = (merchant: Merchant): MerchantWalletConfig => {
  let parsed: unknown;

  try {
    parsed = JSON.parse(merchant.configJson);
  } catch {
    throw new AppError({
      code: "STELLAR_REQUEST_FAILED",
      message: "Merchant wallet configuration is invalid.",
      statusCode: 500,
    });
  }

  const config = parsed as Partial<MerchantWalletConfig>;

  if (
    !config?.loyaltyProgram?.assetCode ||
    !config.loyaltyProgram.pointName ||
    typeof config.loyaltyProgram.totalSupply !== "number" ||
    !config?.systemAccounts?.issuer?.publicKey ||
    !config.systemAccounts.distributor?.publicKey ||
    !config?.network?.networkName ||
    !config.network.horizonUrl ||
    !config.network.nownodeApiKey
  ) {
    throw new AppError({
      code: "STELLAR_REQUEST_FAILED",
      message: "Merchant wallet configuration is incomplete.",
      statusCode: 500,
    });
  }

  return {
    loyaltyProgram: config.loyaltyProgram,
    systemAccounts: config.systemAccounts,
    network: config.network,
  };
};

const normalizeHorizonUrl = (horizonUrl: string) => horizonUrl.replace(/\/+$/, "");

const getAssetBalanceFromAccount = (
  account: HorizonAccountResponse,
  assetCode: string,
  issuerPublicKey: string,
) => {
  const balances = account.balances ?? [];

  return (
    balances.find(
      (balance) =>
        balance.asset_type !== "native" &&
        balance.asset_code === assetCode &&
        balance.asset_issuer === issuerPublicKey,
    )?.balance ?? "0"
  );
};

const fetchDistributorBalance = async (config: MerchantWalletConfig) => {
  const horizonUrl = normalizeHorizonUrl(config.network.horizonUrl);
  const response = await fetch(
    `${horizonUrl}/accounts/${config.systemAccounts.distributor.publicKey}`,
    {
      headers: {
        Accept: "application/json",
        "api-key": config.network.nownodeApiKey,
      },
    },
  );

  if (!response.ok) {
    throw new AppError({
      code: "STELLAR_REQUEST_FAILED",
      message: "Unable to fetch merchant balance from Stellar.",
      statusCode: 502,
      details: {
        status: response.status,
        distributorPublicKey: config.systemAccounts.distributor.publicKey,
      },
    });
  }

  const account = (await response.json()) as HorizonAccountResponse;

  return getAssetBalanceFromAccount(
    account,
    config.loyaltyProgram.assetCode,
    config.systemAccounts.issuer.publicKey,
  );
};

export class GetMerchantBalance {
  async execute(
    merchant: Merchant,
  ): Promise<ResponseEnvelope<{
    merchant: {
      merchantId: string;
      name: string;
      assetCode: string;
      network: string;
    };
    wallet: {
      pointName: string;
      assetCode: string;
      totalSupply: number;
      issuerPublicKey: string;
      distributorPublicKey: string;
      network: string;
      horizonUrl: string;
      balance: string;
      balanceSource: "STELLAR";
    };
  }>> {
    const config = parseMerchantWalletConfig(merchant);
    const balance = await fetchDistributorBalance(config);

    return ok({
      merchant: {
        merchantId: merchant.id,
        name: merchant.name,
        assetCode: merchant.assetCode,
        network: merchant.network,
      },
      wallet: {
        pointName: config.loyaltyProgram.pointName,
        assetCode: config.loyaltyProgram.assetCode,
        totalSupply: config.loyaltyProgram.totalSupply,
        issuerPublicKey: config.systemAccounts.issuer.publicKey,
        distributorPublicKey: config.systemAccounts.distributor.publicKey,
        network: config.network.networkName,
        horizonUrl: normalizeHorizonUrl(config.network.horizonUrl),
        balance,
        balanceSource: "STELLAR",
      },
    });
  }
}
