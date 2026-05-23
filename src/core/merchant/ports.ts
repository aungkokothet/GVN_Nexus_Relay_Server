import type { Merchant } from "./merchant";
import type { MerchantCustomer } from "./customer.js";
import type {
  MerchantEmployee,
  MerchantEmployeeCredential,
  MerchantEmployeeRole,
} from "./employee.js";
import type { MerchantStatus } from "./merchant.js";

export interface CreateMerchantRecord {
  id: string;
  name: string;
  apiKey: string;
  assetCode: string;
  network: string;
  status?: MerchantStatus;
  notes?: string | null;
  configJson: string;
}

export interface MerchantRepository {
  findByAssetCode(assetCode: string): Promise<Merchant | null>;
  findByApiKey(apiKey: string): Promise<Merchant | null>;
  findById(merchantId: string): Promise<Merchant | null>;
  findAll(): Promise<Merchant[]>;
  update(record: {
    id: string;
    name?: string;
    status?: MerchantStatus;
    notes?: string | null;
    apiKey?: string;
  }): Promise<Merchant>;
  create(record: CreateMerchantRecord): Promise<Merchant>;
}

export interface UpsertMerchantCustomerRecord {
  merchantId: string;
  externalCustomerId: string;
  internalUserId: string;
  displayName: string | null;
  phoneNumber: string | null;
  email: string | null;
  metadataJson: string | null;
}

export interface MerchantCustomerRepository {
  upsert(record: UpsertMerchantCustomerRecord): Promise<MerchantCustomer>;
  findAllByMerchantId(merchantId: string): Promise<MerchantCustomer[]>;
  findById(id: string): Promise<MerchantCustomer | null>;
  findByMerchantAndId(
    merchantId: string,
    customerId: string,
  ): Promise<MerchantCustomer | null>;
  findByMerchantAndExternalCustomerId(
    merchantId: string,
    externalCustomerId: string,
  ): Promise<MerchantCustomer | null>;
  findByMerchantAndInternalUserId(
    merchantId: string,
    internalUserId: string,
  ): Promise<MerchantCustomer | null>;
  update(record: {
    id: string;
    displayName?: string | null;
    phoneNumber?: string | null;
    email?: string | null;
    status?: "ACTIVE" | "SUSPENDED" | "DELETED";
    metadataJson?: string | null;
  }): Promise<MerchantCustomer>;
}

export interface UpsertMerchantEmployeeRecord {
  merchantId: string;
  externalEmployeeId: string;
  internalEmployeeId: string;
  role: MerchantEmployeeRole;
  displayName: string | null;
  phoneNumber: string | null;
  email: string | null;
  metadataJson: string | null;
}

export interface MerchantEmployeeRepository {
  upsert(record: UpsertMerchantEmployeeRecord): Promise<MerchantEmployee>;
  findById(employeeId: string): Promise<MerchantEmployee | null>;
  findByMerchantAndExternalEmployeeId(
    merchantId: string,
    externalEmployeeId: string,
  ): Promise<MerchantEmployee | null>;
  findAllByMerchantId(merchantId: string): Promise<MerchantEmployee[]>;
  create(record: UpsertMerchantEmployeeRecord): Promise<MerchantEmployee>;
  update(record: {
    id: string;
    displayName?: string | null;
    phoneNumber?: string | null;
    email?: string | null;
    role?: MerchantEmployeeRole;
    status?: "ACTIVE" | "SUSPENDED" | "DELETED";
    metadataJson?: string | null;
  }): Promise<MerchantEmployee>;
}

export interface CreateMerchantEmployeeCredentialRecord {
  employeeId: string;
  loginIdentifier: string;
  passwordHash: string;
  mustResetPassword: boolean;
}

export interface MerchantEmployeeCredentialRepository {
  findByEmployeeId(employeeId: string): Promise<MerchantEmployeeCredential | null>;
  findByLoginIdentifier(
    loginIdentifier: string,
  ): Promise<MerchantEmployeeCredential | null>;
  create(
    record: CreateMerchantEmployeeCredentialRecord,
  ): Promise<MerchantEmployeeCredential>;
  upsert(
    record: CreateMerchantEmployeeCredentialRecord,
  ): Promise<MerchantEmployeeCredential>;
}

export interface WalletLookupResult {
  walletId: string;
  publicKey: string;
  status: string;
  network: string;
}

export interface WalletLookup {
  findByUserId(userId: string): Promise<WalletLookupResult | null>;
}
