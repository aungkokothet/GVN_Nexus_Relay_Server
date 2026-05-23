import "dotenv/config";
import { randomUUID } from "node:crypto";
import { buildServer } from "../src/server.js";

const adminPassword = process.env.ADMIN_PASSWORD;

if (!adminPassword) {
  throw new Error("ADMIN_PASSWORD is required to run lifecycle verification.");
}

const timestamp = Date.now();
const assetCode = `FT${String(timestamp).slice(-10)}`.slice(0, 12);
const employeeLogin = `owner_${String(timestamp).slice(-8)}`;
const employeePassword = "TempPass123";
const mobilePassword = "TestPass123";
const resetMobilePassword = "ResetPass123";
const mobilePhone = `+959${String(timestamp).slice(-7)}`;
const mobileEmail = `mobile${String(timestamp).slice(-6)}@example.com`;

const expectStatus = (statusCode: number, expected: number, body: string, step: string) => {
  if (statusCode !== expected) {
    throw new Error(`${step} failed with ${statusCode}: ${body}`);
  }
};

const parseJson = <T>(payload: string, step: string): T => {
  try {
    return JSON.parse(payload) as T;
  } catch (error) {
    throw new Error(`${step} returned invalid JSON: ${String(error)}`);
  }
};

const buildCredentialFile = (input: {
  customerId: string;
  customerName: string;
  phone: string;
  assetCode: string;
}) => {
  const publicKey = `GTEST${randomUUID().replace(/-/g, "").toUpperCase().slice(0, 50)}`;
  const secret = `STEST${randomUUID().replace(/-/g, "").toUpperCase().slice(0, 50)}`;

  return [
    `Customer ID: ${input.customerId}`,
    `Customer Name: ${input.customerName}`,
    `Phone: ${input.phone}`,
    `Public Key: ${publicKey}`,
    `Secret: ${secret}`,
    `Recovery Phrase: test recovery phrase ${input.customerId}`,
    `Derivation Path: m/44'/148'/${String(timestamp).slice(-3)}`,
    `Asset Code: ${input.assetCode}`,
  ].join("\n");
};

const run = async () => {
  const app = buildServer();

  try {
    const onboardResponse = await app.inject({
      method: "POST",
      url: "/internal/merchant/onboard-config",
      headers: {
        authorization: `Bearer ${adminPassword}`,
      },
      payload: {
        businessProfile: {
          merchantName: `Lifecycle Merchant ${timestamp}`,
        },
        loyaltyProgram: {
          pointName: `Points ${String(timestamp).slice(-4)}`,
          assetCode,
          totalSupply: 1000000,
        },
        systemAccounts: {
          issuer: {
            publicKey: "GDCNAPPUER225QSWI3YNTC632TAX6CXKMHLBPP7OP75JMARX4HZLZEIV",
            encryptedSeed:
              "idQGEeeL5IW/MDVBq8qEQAjszZJ4eklTLrthDsBndVkME9KNGR09syKip2liBlXVFCL3esp1reNhQWK+u2MWzKPj6u/2obZ8",
            encryption: {
              method: "aes-256-gcm",
              kdf: "scrypt",
              salt: "3dEVbwmxFNEXbSS9g8Ts4A==",
              iv: "hcg9HXTuPXKnIiy7",
              version: 1,
            },
          },
          distributor: {
            publicKey: "GCEDQK727DLJJO6AW3UAYVTLZC55QN4UT4KYJ6R5JARVRGAOAPZ26S5B",
            encryptedSeed:
              "4qYQzly07GNNhnv034RKqDx5KEEalNWg6e2FZX5XCmusSyH4AwklFzJDuUXxyiBnI9Q6fIZr79+2eOXuAh0ZpDGvQX0nl+N4",
            encryption: {
              method: "aes-256-gcm",
              kdf: "scrypt",
              salt: "mmnFDu2ajkf/Our7qcV17A==",
              iv: "R/AktHj4zzmKngL8",
              version: 1,
            },
          },
        },
        network: {
          networkName: "Mainnet",
          horizonUrl: "https://xlm.nownodes.io",
          nownodeApiKey: "test-nownode-key",
        },
        importSource: "Lifecycle Verification",
        packageVersion: "1.0.0",
      },
    });
    expectStatus(onboardResponse.statusCode, 200, onboardResponse.body, "Merchant onboarding");
    const onboardPayload = parseJson<{ data: { merchantId: string; apiKey: string } }>(
      onboardResponse.body,
      "Merchant onboarding",
    );

    const createEmployeeResponse = await app.inject({
      method: "POST",
      url: `/internal/merchant/${onboardPayload.data.merchantId}/employees`,
      headers: {
        authorization: `Bearer ${adminPassword}`,
        "content-type": "application/json",
      },
      payload: {
        externalEmployeeId: `owner-${timestamp}`,
        displayName: "Lifecycle Owner",
        phoneNumber: "+959111111111",
        email: `owner${String(timestamp).slice(-6)}@example.com`,
        role: "OWNER",
        loginIdentifier: employeeLogin,
        temporaryPassword: employeePassword,
      },
    });
    expectStatus(createEmployeeResponse.statusCode, 200, createEmployeeResponse.body, "Create employee");

    const merchantLoginResponse = await app.inject({
      method: "POST",
      url: "/api/v1/merchant/auth/login",
      headers: {
        "content-type": "application/json",
      },
      payload: {
        merchantCode: assetCode,
        loginIdentifier: employeeLogin,
        password: employeePassword,
      },
    });
    expectStatus(merchantLoginResponse.statusCode, 200, merchantLoginResponse.body, "Merchant runtime login");
    const merchantLoginPayload = parseJson<{ data: { token: string } }>(
      merchantLoginResponse.body,
      "Merchant runtime login",
    );

    const signupResponse = await app.inject({
      method: "POST",
      url: "/api/v1/SignUp",
      headers: {
        "content-type": "application/json",
        "x-merchant-api-key": onboardPayload.data.apiKey,
      },
      payload: {
        firstName: "Lifecycle",
        lastName: "Customer",
        email: mobileEmail,
        phone: mobilePhone,
        password: mobilePassword,
        userType: "Customer",
      },
    });
    expectStatus(signupResponse.statusCode, 200, signupResponse.body, "Mobile signup");

    const customerListResponse = await app.inject({
      method: "GET",
      url: "/api/v1/merchant/customers",
      headers: {
        authorization: `Bearer ${merchantLoginPayload.data.token}`,
      },
    });
    expectStatus(customerListResponse.statusCode, 200, customerListResponse.body, "Customer list");
    const customerListPayload = parseJson<{
      data: {
        customers: Array<{
          customerId: string;
          displayName: string | null;
          phoneNumber: string | null;
          status: string;
        }>;
      };
    }>(customerListResponse.body, "Customer list");
    const customer = customerListPayload.data.customers.find((entry) => entry.phoneNumber === mobilePhone);

    if (!customer) {
      throw new Error("Mobile signup customer was not visible in merchant customer list.");
    }

    const exportResponse = await app.inject({
      method: "POST",
      url: "/api/v1/merchant/customers/export",
      headers: {
        authorization: `Bearer ${merchantLoginPayload.data.token}`,
        "content-type": "application/json",
      },
      payload: {
        customerIds: [customer.customerId],
      },
    });
    expectStatus(exportResponse.statusCode, 200, exportResponse.body, "Customer export");

    const credentialFile = buildCredentialFile({
      customerId: customer.customerId,
      customerName: customer.displayName ?? "Lifecycle Customer",
      phone: mobilePhone,
      assetCode,
    });

    const importResponse = await app.inject({
      method: "POST",
      url: "/api/v1/merchant/customers/credentials/import",
      headers: {
        authorization: `Bearer ${merchantLoginPayload.data.token}`,
        "content-type": "application/json",
      },
      payload: {
        files: [
          {
            name: `customer-${customer.customerId}.txt`,
            content: credentialFile,
          },
        ],
      },
    });
    expectStatus(importResponse.statusCode, 200, importResponse.body, "Customer import");
    const importPayload = parseJson<{ data: { importedCount: number; batchId: string } }>(
      importResponse.body,
      "Customer import",
    );

    if (importPayload.data.importedCount !== 1) {
      throw new Error(`Expected 1 imported customer, got ${importPayload.data.importedCount}.`);
    }

    const resetPasswordResponse = await app.inject({
      method: "POST",
      url: `/api/v1/merchant/customers/${customer.customerId}/reset-mobile-password`,
      headers: {
        authorization: `Bearer ${merchantLoginPayload.data.token}`,
        "content-type": "application/json",
      },
      payload: {
        newPassword: resetMobilePassword,
      },
    });
    expectStatus(
      resetPasswordResponse.statusCode,
      200,
      resetPasswordResponse.body,
      "Merchant mobile password reset",
    );

    const oldMobileLoginResponse = await app.inject({
      method: "POST",
      url: "/api/v1/signin",
      headers: {
        "content-type": "application/json",
        "x-merchant-api-key": onboardPayload.data.apiKey,
      },
      payload: {
        phone: mobilePhone,
        password: mobilePassword,
      },
    });
    expectStatus(
      oldMobileLoginResponse.statusCode,
      401,
      oldMobileLoginResponse.body,
      "Mobile login with old password after reset",
    );

    const mobileLoginResponse = await app.inject({
      method: "POST",
      url: "/api/v1/signin",
      headers: {
        "content-type": "application/json",
        "x-merchant-api-key": onboardPayload.data.apiKey,
      },
      payload: {
        phone: mobilePhone,
        password: resetMobilePassword,
      },
    });
    expectStatus(mobileLoginResponse.statusCode, 200, mobileLoginResponse.body, "Mobile login");
    const mobileLoginPayload = parseJson<{ token: string }>(mobileLoginResponse.body, "Mobile login");

    const walletResponse = await app.inject({
      method: "GET",
      url: "/api/v1/wallet/credentials",
      headers: {
        authorization: `Bearer ${mobileLoginPayload.token}`,
        "x-merchant-api-key": onboardPayload.data.apiKey,
      },
    });
    expectStatus(walletResponse.statusCode, 200, walletResponse.body, "Wallet credentials");
    const walletPayload = parseJson<{
      data: {
        customer: { status: string };
        wallet: { publicKey: string; currentBalance: string; assetCode: string };
      };
    }>(walletResponse.body, "Wallet credentials");

    if (walletPayload.data.customer.status !== "ACTIVE") {
      throw new Error(`Expected customer lifecycle ACTIVE after wallet fetch, got ${walletPayload.data.customer.status}.`);
    }

    console.log("Lifecycle verification passed.");
    console.log(
      JSON.stringify(
        {
          merchantId: onboardPayload.data.merchantId,
          customerId: customer.customerId,
          importBatchId: importPayload.data.batchId,
          walletPublicKey: walletPayload.data.wallet.publicKey,
          assetCode: walletPayload.data.wallet.assetCode,
          currentBalance: walletPayload.data.wallet.currentBalance,
        },
        null,
        2,
      ),
    );
  } finally {
    await app.close();
  }
};

run().catch((error) => {
  console.error(error instanceof Error ? error.message : String(error));
  process.exitCode = 1;
});
