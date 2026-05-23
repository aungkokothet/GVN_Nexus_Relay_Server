import { randomUUID } from "node:crypto";
import type { FastifyInstance } from "fastify";
import { ZodError, z } from "zod";
import { AppError, ok } from "../../../../../core/errors.js";
import { buildMerchantInternalUserId } from "../../../../../core/merchant/merchant.js";
import { Wallet } from "../../../../../core/wallet/wallet.js";
import { WalletNetwork } from "../../../../../core/wallet/wallet-network.js";
import { PrismaMerchantCustomerRepository } from "../../../../../infrastructure/persistence/prisma/merchant-customer-prisma-repository.js";
import { PrismaSecretKeyStore } from "../../../../../infrastructure/persistence/prisma/secret-key-prisma-store.js";
import { PrismaWalletRepository } from "../../../../../infrastructure/persistence/prisma/wallet-prisma-repository.js";
import { PrismaWalletLookup } from "../../../../../infrastructure/persistence/prisma/wallet-prisma-lookup.js";
import { PrismaMerchantCustomerBatchRepository } from "../../../../../infrastructure/persistence/prisma/merchant-customer-batch-prisma-repository.js";
import { PrismaMobileAppUserRepository } from "../../../../../infrastructure/persistence/prisma/mobile-app-user-prisma-repository.js";
import { ResetMobileAppUserPassword } from "../../../../../application/mobile-user/reset-mobile-app-user-password.js";
import { authenticateMerchantClusterEmployee } from "../merchant-cluster-auth.js";
import {
  getMerchantCustomerLifecycleState,
  mergeMerchantCustomerMetadata,
  parseMerchantCustomerMetadata,
} from "../../../../../application/merchant/customer-runtime-metadata.js";

const customerRepository = new PrismaMerchantCustomerRepository();
const walletLookup = new PrismaWalletLookup();
const walletRepository = new PrismaWalletRepository();
const secretKeyStore = new PrismaSecretKeyStore();
const batchRepository = new PrismaMerchantCustomerBatchRepository();
const mobileAppUserRepository = new PrismaMobileAppUserRepository();
const resetMobileAppUserPassword = new ResetMobileAppUserPassword(
  mobileAppUserRepository,
);

const createCustomerSchema = z.object({
  externalCustomerId: z.string().trim().min(1).optional(),
  displayName: z.string().trim().min(1),
  phoneNumber: z.string().trim().min(1),
  email: z.string().trim().email().optional().nullable(),
  refId1: z.string().trim().optional().nullable(),
  refId2: z.string().trim().optional().nullable(),
});

const updateCustomerSchema = z.object({
  displayName: z.string().trim().min(1).optional().nullable(),
  phoneNumber: z.string().trim().min(1).optional().nullable(),
  email: z.string().trim().email().optional().nullable(),
  status: z.enum(["ACTIVE", "SUSPENDED", "DELETED"]).optional(),
  refId1: z.string().trim().optional().nullable(),
  refId2: z.string().trim().optional().nullable(),
});

const exportCustomersSchema = z.object({
  customerIds: z.array(z.string().trim().min(1)).optional(),
});

const importCredentialsSchema = z.object({
  files: z.array(
    z.object({
      name: z.string().trim().min(1),
      content: z.string().min(1),
    }),
  ).min(1),
});

const resetMobilePasswordSchema = z.object({
  newPassword: z.string().min(6),
});

const parseNetwork = (network: string) =>
  network.toUpperCase().includes("MAIN") ? WalletNetwork.MAINNET : WalletNetwork.TESTNET;

const serializeBatchResult = (value: unknown) => JSON.stringify(value, null, 2);

const formatCustomerRow = async (
  customer: Awaited<ReturnType<typeof customerRepository.findAllByMerchantId>>[number],
) => {
  const wallet = await walletLookup.findByUserId(customer.internalUserId);
  const metadata = parseMerchantCustomerMetadata(customer.metadataJson);
  const lifecycleState = getMerchantCustomerLifecycleState(
    customer.metadataJson,
    customer.status,
    Boolean(wallet),
  );

  return {
    customerId: customer.id,
    externalCustomerId: customer.externalCustomerId,
    internalUserId: customer.internalUserId,
    displayName: customer.displayName,
    phoneNumber: customer.phoneNumber,
    email: customer.email,
    status: lifecycleState,
    merchantStatus: customer.status,
    refId1: metadata.refId1 ?? null,
    refId2: metadata.refId2 ?? null,
    pointsBalance: metadata.pointsBalance ?? 0,
    totalPointsEarned: metadata.totalPointsEarned ?? 0,
    totalPointsRedeemed: metadata.totalPointsRedeemed ?? 0,
    lastActivityAt: metadata.lastActivityAt ?? null,
    mobileLinked: Boolean(metadata.mobileAppUserId),
    mobilePasswordResetAt: metadata.mobilePasswordResetAt ?? null,
    createdAt: customer.createdAt.toISOString(),
    updatedAt: customer.updatedAt.toISOString(),
    wallet: {
      exists: Boolean(wallet),
      walletId: wallet?.walletId ?? null,
      publicKey: wallet?.publicKey ?? null,
      network: wallet?.network ?? null,
      status: wallet?.status ?? null,
    },
  };
};

const csvEscape = (value: string | number | null) => {
  if (value === null || value === undefined) {
    return "";
  }

  const stringValue = String(value);
  if (/[",\n]/.test(stringValue)) {
    return `"${stringValue.replace(/"/g, '""')}"`;
  }

  return stringValue;
};

const buildCustomerExportCsv = (rows: Awaited<ReturnType<typeof formatCustomerRow>>[]) => {
  const header = [
    "customerId",
    "name",
    "phone",
    "email",
    "refId1",
    "refId2",
    "status",
    "pointsBalance",
    "totalPointsEarned",
    "totalPointsRedeemed",
    "lastActivityAt",
    "createdAt",
  ];

  const dataRows = rows.map((row) =>
    [
      row.customerId,
      row.displayName ?? "",
      row.phoneNumber ?? "",
      row.email ?? "",
      row.refId1 ?? "",
      row.refId2 ?? "",
      row.status,
      row.pointsBalance,
      row.totalPointsEarned,
      row.totalPointsRedeemed,
      row.lastActivityAt ?? "",
      row.createdAt,
    ]
      .map(csvEscape)
      .join(","),
  );

  return [header.join(","), ...dataRows].join("\n");
};

const parseDappCredentialFile = (content: string) => {
  const readField = (label: string) => {
    const pattern = new RegExp(`^${label}:\\s*(.+)$`, "mi");
    return content.match(pattern)?.[1]?.trim() ?? null;
  };

  const customerId = readField("Customer ID");
  const customerName = readField("Customer Name");
  const phone = readField("Phone");
  const publicKey = readField("Public Key");
  const secret = readField("Secret");
  const recoveryPhrase = readField("Recovery Phrase");
  const derivationPath = readField("Derivation Path");
  const assetCode = readField("Asset Code");

  if (!customerId || !publicKey || !secret || !assetCode) {
    throw new AppError({
      code: "VALIDATION_ERROR",
      message: "Credential file is missing required customer wallet fields.",
      statusCode: 400,
    });
  }

  return {
    customerId,
    customerName,
    phone,
    publicKey,
    secret,
    recoveryPhrase,
    derivationPath,
    assetCode,
  };
};

export const registerMerchantCustomerRuntimeRoutes = (app: FastifyInstance) => {
  app.get("/api/v1/merchant/customers", async (request) => {
    const { merchant } = await authenticateMerchantClusterEmployee(request);
    const query = (request.query ?? {}) as {
      search?: string;
    };

    const search = query.search?.trim().toLowerCase() ?? "";
    const customers = await customerRepository.findAllByMerchantId(merchant.id);
    const filtered = customers.filter((customer) => {
      if (!search) {
        return true;
      }

      const values = [
        customer.displayName,
        customer.phoneNumber,
        customer.email,
        customer.externalCustomerId,
        customer.internalUserId,
      ]
        .filter(Boolean)
        .map((value) => String(value).toLowerCase());

      return values.some((value) => value.includes(search));
    });

    const rows = await Promise.all(filtered.map((customer) => formatCustomerRow(customer)));

    return ok({
      customers: rows,
      count: rows.length,
    });
  });

  app.post("/api/v1/merchant/customers", async (request) => {
    try {
      const { merchant } = await authenticateMerchantClusterEmployee(request);
      const input = createCustomerSchema.parse(request.body);
      const externalCustomerId =
        input.externalCustomerId ?? `cust_${Date.now()}_${randomUUID().slice(0, 6)}`;

      const customer = await customerRepository.upsert({
        merchantId: merchant.id,
        externalCustomerId,
        internalUserId: buildMerchantInternalUserId(merchant.id, externalCustomerId),
        displayName: input.displayName,
        phoneNumber: input.phoneNumber,
        email: input.email ?? null,
        metadataJson: JSON.stringify({
          source: "merchant-ui",
          lifecycleState: "REGISTERED",
          refId1: input.refId1 ?? null,
          refId2: input.refId2 ?? null,
          pointsBalance: 0,
          totalPointsEarned: 0,
          totalPointsRedeemed: 0,
          lastActivityAt: null,
        }),
      });

      return ok(await formatCustomerRow(customer));
    } catch (error) {
      if (error instanceof ZodError) {
        throw new AppError({
          code: "VALIDATION_ERROR",
          message: "Invalid customer payload",
          statusCode: 400,
          details: error.issues,
        });
      }

      throw error;
    }
  });

  app.patch("/api/v1/merchant/customers/:customerId", async (request) => {
    try {
      const { merchant } = await authenticateMerchantClusterEmployee(request);
      const { customerId } = request.params as { customerId: string };
      const input = updateCustomerSchema.parse(request.body);
      const existing = await customerRepository.findByMerchantAndId(merchant.id, customerId);

      if (!existing) {
        throw new AppError({
          code: "NOT_FOUND",
          message: "Merchant customer not found.",
          statusCode: 404,
        });
      }

      const nextLifecycleState =
        input.status === "DELETED"
          ? "DELETED"
          : input.status === "SUSPENDED"
            ? "SUSPENDED"
            : input.status === "ACTIVE"
              ? "ACTIVE"
              : undefined;

      const customer = await customerRepository.update({
        id: existing.id,
        displayName: input.displayName ?? existing.displayName,
        phoneNumber: input.phoneNumber ?? existing.phoneNumber,
        email: input.email ?? existing.email,
        status: input.status ?? existing.status,
        metadataJson: mergeMerchantCustomerMetadata(existing.metadataJson, {
          refId1:
            input.refId1 ?? parseMerchantCustomerMetadata(existing.metadataJson).refId1 ?? null,
          refId2:
            input.refId2 ?? parseMerchantCustomerMetadata(existing.metadataJson).refId2 ?? null,
          lifecycleState: nextLifecycleState,
        }),
      });

      return ok(await formatCustomerRow(customer));
    } catch (error) {
      if (error instanceof ZodError) {
        throw new AppError({
          code: "VALIDATION_ERROR",
          message: "Invalid customer update payload",
          statusCode: 400,
          details: error.issues,
        });
      }

      throw error;
    }
  });

  app.delete("/api/v1/merchant/customers/:customerId", async (request) => {
    const { merchant } = await authenticateMerchantClusterEmployee(request);
    const { customerId } = request.params as { customerId: string };
    const existing = await customerRepository.findByMerchantAndId(merchant.id, customerId);

    if (!existing) {
      throw new AppError({
        code: "NOT_FOUND",
        message: "Merchant customer not found.",
        statusCode: 404,
      });
    }

    const customer = await customerRepository.update({
      id: existing.id,
      status: "DELETED",
      metadataJson: mergeMerchantCustomerMetadata(existing.metadataJson, {
        lifecycleState: "DELETED",
      }),
    });

    return ok(await formatCustomerRow(customer));
  });

  app.post(
    "/api/v1/merchant/customers/:customerId/reset-mobile-password",
    async (request) => {
      try {
        const { merchant } = await authenticateMerchantClusterEmployee(request);
        const { customerId } = request.params as { customerId: string };
        const input = resetMobilePasswordSchema.parse(request.body);
        const customer = await customerRepository.findByMerchantAndId(
          merchant.id,
          customerId,
        );

        if (!customer) {
          throw new AppError({
            code: "NOT_FOUND",
            message: "Merchant customer not found.",
            statusCode: 404,
          });
        }

        const metadata = parseMerchantCustomerMetadata(customer.metadataJson);
        const mobileAppUserId = metadata.mobileAppUserId?.trim();

        if (!mobileAppUserId) {
          throw new AppError({
            code: "VALIDATION_ERROR",
            message:
              "This customer is not linked to a mobile app login yet, so there is no password to reset.",
            statusCode: 400,
          });
        }

        await resetMobileAppUserPassword.execute({
          userId: mobileAppUserId,
          newPassword: input.newPassword,
        });

        const resetAt = new Date().toISOString();
        await customerRepository.update({
          id: customer.id,
          metadataJson: mergeMerchantCustomerMetadata(customer.metadataJson, {
            lastActivityAt: resetAt,
            mobilePasswordResetAt: resetAt,
          }),
        });

        return ok({
          customerId: customer.id,
          mobileAppUserId,
          passwordResetAt: resetAt,
        });
      } catch (error) {
        if (error instanceof ZodError) {
          throw new AppError({
            code: "VALIDATION_ERROR",
            message: "Invalid mobile password reset request",
            statusCode: 400,
            details: error.issues,
          });
        }

        throw error;
      }
    },
  );

  app.post("/api/v1/merchant/customers/export", async (request, reply) => {
    let batchId: string | null = null;

    try {
      const { merchant } = await authenticateMerchantClusterEmployee(request);
      const input = exportCustomersSchema.parse(request.body ?? {});
      const customers = await customerRepository.findAllByMerchantId(merchant.id);
      const filtered = input.customerIds?.length
        ? customers.filter((customer) => input.customerIds?.includes(customer.id))
        : customers;
      const rows = await Promise.all(filtered.map((customer) => formatCustomerRow(customer)));
      const csv = buildCustomerExportCsv(rows);
      const fileName = `customers-${new Date().toISOString().slice(0, 10)}.csv`;
      const batch = await batchRepository.start({
        merchantId: merchant.id,
        batchType: "EXPORT",
        source: "MERCHANT_RUNTIME_API",
        fileName,
        requestJson: serializeBatchResult({
          customerIds: input.customerIds ?? null,
        }),
      });

      batchId = batch.id;

      await batchRepository.complete({
        batchId,
        customerCount: rows.length,
        resultJson: serializeBatchResult({
          fileName,
          customerIds: rows.map((row) => row.customerId),
        }),
      });

      reply.header("Content-Type", "text/csv; charset=utf-8");
      reply.header("Content-Disposition", `attachment; filename=${fileName}`);
      reply.header("X-Customer-Export-Batch-Id", batchId);
      return reply.send(csv);
    } catch (error) {
      if (batchId) {
        await batchRepository.fail({
          batchId,
          resultJson: serializeBatchResult({
            message: error instanceof Error ? error.message : "Customer export failed.",
          }),
        });
      }

      if (error instanceof ZodError) {
        throw new AppError({
          code: "VALIDATION_ERROR",
          message: "Invalid customer export request",
          statusCode: 400,
          details: error.issues,
        });
      }

      throw error;
    }
  });

  app.post("/api/v1/merchant/customers/credentials/import", async (request) => {
    let batchId: string | null = null;

    try {
      const { merchant } = await authenticateMerchantClusterEmployee(request);
      const input = importCredentialsSchema.parse(request.body);
      const importedAt = new Date();
      const importedCustomers: Array<Awaited<ReturnType<typeof formatCustomerRow>>> = [];
      const batch = await batchRepository.start({
        merchantId: merchant.id,
        batchType: "IMPORT",
        source: "MERCHANT_RUNTIME_API",
        fileName:
          input.files.length === 1
            ? input.files[0]?.name ?? null
            : `batch-${importedAt.toISOString()}`,
        requestJson: serializeBatchResult({
          files: input.files.map((file) => file.name),
        }),
      });

      batchId = batch.id;

      for (const file of input.files) {
        const parsed = parseDappCredentialFile(file.content);
        const customer =
          (await customerRepository.findByMerchantAndId(merchant.id, parsed.customerId)) ??
          (await customerRepository.findByMerchantAndExternalCustomerId(
            merchant.id,
            parsed.customerId,
          )) ??
          (await customerRepository
            .findAllByMerchantId(merchant.id)
            .then((customers) =>
              customers.find((entry) => entry.phoneNumber?.trim() === parsed.phone?.trim()) ?? null,
            ));

        if (!customer) {
          throw new AppError({
            code: "NOT_FOUND",
            message: `Merchant customer ${parsed.customerId} not found for credential import.`,
            statusCode: 404,
          });
        }

        const walletPayload = {
          source: "LOYALTY_DAPP_IMPORT",
          assetCode: parsed.assetCode,
          derivationPath: parsed.derivationPath,
          recoveryPhraseIncluded: Boolean(parsed.recoveryPhrase),
          importedAt: importedAt.toISOString(),
          customerId: parsed.customerId,
          customerName: parsed.customerName,
          phone: parsed.phone,
          importBatchId: batchId,
          importFileName: file.name,
        };

        const existingWallet = await walletRepository.findByUserId(customer.internalUserId);

        if (existingWallet) {
          const wallet = Wallet.fromPersistence(existingWallet);
          wallet.activate();
          await walletRepository.update({
            ...wallet.toProps(),
            publicKey: parsed.publicKey,
            metadata: walletPayload,
          });
          await secretKeyStore.save(
            existingWallet.id,
            JSON.stringify({
              secret: parsed.secret,
              recoveryPhrase: parsed.recoveryPhrase,
              derivationPath: parsed.derivationPath,
              assetCode: parsed.assetCode,
              importedAt: importedAt.toISOString(),
            }),
          );
        } else {
          const wallet = Wallet.create({
            id: randomUUID(),
            userId: customer.internalUserId,
            publicKey: parsed.publicKey,
            network: parseNetwork(merchant.network),
            metadata: walletPayload,
          });
          wallet.activate();
          await walletRepository.save(wallet.toProps());
          await secretKeyStore.save(
            wallet.toProps().id,
            JSON.stringify({
              secret: parsed.secret,
              recoveryPhrase: parsed.recoveryPhrase,
              derivationPath: parsed.derivationPath,
              assetCode: parsed.assetCode,
              importedAt: importedAt.toISOString(),
            }),
          );
        }

        const updatedCustomer = await customerRepository.update({
          id: customer.id,
          metadataJson: mergeMerchantCustomerMetadata(customer.metadataJson, {
            lifecycleState: "PROVISIONED",
            walletImportedAt: importedAt.toISOString(),
            walletAssetCode: parsed.assetCode,
            walletPublicKey: parsed.publicKey,
            derivationPath: parsed.derivationPath,
            importBatchId: batchId,
            importFileName: file.name,
            lastActivityAt: importedAt.toISOString(),
          }),
        });

        importedCustomers.push(await formatCustomerRow(updatedCustomer));
      }

      await batchRepository.complete({
        batchId,
        customerCount: importedCustomers.length,
        resultJson: serializeBatchResult({
          importedCount: importedCustomers.length,
          customerIds: importedCustomers.map((customer) => customer.customerId),
        }),
      });

      return ok({
        batchId,
        importedCount: importedCustomers.length,
        customers: importedCustomers,
      });
    } catch (error) {
      if (batchId) {
        await batchRepository.fail({
          batchId,
          resultJson: serializeBatchResult({
            message:
              error instanceof Error ? error.message : "Customer credential import failed.",
          }),
        });
      }

      if (error instanceof ZodError) {
        throw new AppError({
          code: "VALIDATION_ERROR",
          message: "Invalid customer credential import request",
          statusCode: 400,
          details: error.issues,
        });
      }

      throw error;
    }
  });
};
