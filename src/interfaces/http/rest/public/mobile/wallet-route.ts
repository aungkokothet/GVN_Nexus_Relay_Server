import type { FastifyInstance } from "fastify";
import { AppError, ok } from "../../../../../core/errors.js";
import { PrismaMerchantCustomerRepository } from "../../../../../infrastructure/persistence/prisma/merchant-customer-prisma-repository.js";
import { PrismaSecretKeyStore } from "../../../../../infrastructure/persistence/prisma/secret-key-prisma-store.js";
import { PrismaWalletRepository } from "../../../../../infrastructure/persistence/prisma/wallet-prisma-repository.js";
import { authenticateMobileUser } from "../mobile-user-auth.js";
import {
  getMerchantCustomerLifecycleState,
  mergeMerchantCustomerMetadata,
  parseMerchantCustomerMetadata,
} from "../../../../../application/merchant/customer-runtime-metadata.js";

interface MerchantWalletConfig {
  loyaltyProgram: {
    pointName: string;
    assetCode: string;
  };
  systemAccounts: {
    issuer: {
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

const customerRepository = new PrismaMerchantCustomerRepository();
const walletRepository = new PrismaWalletRepository();
const secretKeyStore = new PrismaSecretKeyStore();

const normalizeHorizonUrl = (horizonUrl: string) => horizonUrl.replace(/\/+$/, "");

const parseMerchantWalletConfig = (configJson: string): MerchantWalletConfig => {
  let parsed: unknown;

  try {
    parsed = JSON.parse(configJson);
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
    !config?.systemAccounts?.issuer?.publicKey ||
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

  return config as MerchantWalletConfig;
};

const fetchCustomerAssetBalance = async (
  horizonUrl: string,
  apiKey: string,
  publicKey: string,
  assetCode: string,
  issuerPublicKey: string,
) => {
  const response = await fetch(`${normalizeHorizonUrl(horizonUrl)}/accounts/${publicKey}`, {
    headers: {
      Accept: "application/json",
      "api-key": apiKey,
    },
  });

  if (!response.ok) {
    return "0";
  }

  const account = (await response.json()) as HorizonAccountResponse;
  const balance = account.balances?.find(
    (item) =>
      item.asset_type !== "native" &&
      item.asset_code === assetCode &&
      item.asset_issuer === issuerPublicKey,
  );

  return balance?.balance ?? "0";
};

export const registerMobileWalletRoutes = (app: FastifyInstance) => {
  app.get("/api/v1/wallet/credentials", async (request) => {
    const { merchant, user } = await authenticateMobileUser(request);
    const internalUserId = `${merchant.id}:${user.id}`;
    const customer = await customerRepository.findByMerchantAndInternalUserId(
      merchant.id,
      internalUserId,
    );

    if (!customer) {
      throw new AppError({
        code: "NOT_FOUND",
        message: "Merchant customer not found for mobile user.",
        statusCode: 404,
      });
    }

    const wallet = await walletRepository.findByUserId(customer.internalUserId);

    if (!wallet) {
      throw new AppError({
        code: "NOT_FOUND",
        message: "Wallet credentials have not been provisioned yet.",
        statusCode: 404,
      });
    }

    const metadata = parseMerchantCustomerMetadata(customer.metadataJson);
    const secretPayload = JSON.parse(await secretKeyStore.load(wallet.id)) as {
      secret?: string;
      recoveryPhrase?: string | null;
      derivationPath?: string | null;
      assetCode?: string | null;
      importedAt?: string | null;
    };
    const merchantConfig = parseMerchantWalletConfig(merchant.configJson);
    const assetCode =
      secretPayload.assetCode ??
      String(
        wallet.metadata?.assetCode ??
          metadata.walletAssetCode ??
          merchantConfig.loyaltyProgram.assetCode,
      );
    const balance = await fetchCustomerAssetBalance(
      merchantConfig.network.horizonUrl,
      merchantConfig.network.nownodeApiKey,
      wallet.publicKey,
      assetCode,
      merchantConfig.systemAccounts.issuer.publicKey,
    );

    const currentLifecycleState = getMerchantCustomerLifecycleState(
      customer.metadataJson,
      customer.status,
      true,
    );
    const activeCustomer =
      currentLifecycleState === "ACTIVE"
        ? customer
        : await customerRepository.update({
            id: customer.id,
            metadataJson: mergeMerchantCustomerMetadata(customer.metadataJson, {
              lifecycleState: "ACTIVE",
              lastActivityAt: new Date().toISOString(),
            }),
          });

    return ok({
      customer: {
        customerId: activeCustomer.id,
        merchantId: activeCustomer.merchantId,
        displayName: activeCustomer.displayName,
        phoneNumber: activeCustomer.phoneNumber,
        email: activeCustomer.email,
        status: getMerchantCustomerLifecycleState(
          activeCustomer.metadataJson,
          activeCustomer.status,
          true,
        ),
      },
      wallet: {
        walletId: wallet.id,
        publicKey: wallet.publicKey,
        secret: secretPayload.secret ?? "",
        recoveryPhrase: secretPayload.recoveryPhrase ?? null,
        derivationPath:
          secretPayload.derivationPath ??
          String(wallet.metadata?.derivationPath ?? metadata.derivationPath ?? ""),
        assetCode,
        network: wallet.network,
        status: wallet.status,
        provisionedAt:
          secretPayload.importedAt ??
          String(wallet.metadata?.importedAt ?? metadata.walletImportedAt ?? ""),
        horizonUrl: normalizeHorizonUrl(merchantConfig.network.horizonUrl),
        nownodeApiKey: merchantConfig.network.nownodeApiKey,
        pointName: merchantConfig.loyaltyProgram.pointName,
        currentBalance: balance,
      },
    });
  });
};
