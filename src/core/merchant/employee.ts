export type MerchantEmployeeRole =
  | "OWNER"
  | "ADMIN"
  | "MANAGER"
  | "CASHIER"
  | "STAFF";

export type MerchantActorStatus = "ACTIVE" | "SUSPENDED" | "DELETED";

export interface MerchantEmployee {
  id: string;
  merchantId: string;
  externalEmployeeId: string;
  internalEmployeeId: string;
  role: MerchantEmployeeRole;
  displayName: string | null;
  phoneNumber: string | null;
  email: string | null;
  status: MerchantActorStatus;
  metadataJson: string | null;
  createdAt: Date;
  updatedAt: Date;
}

export interface MerchantEmployeeCredential {
  employeeId: string;
  loginIdentifier: string;
  passwordHash: string;
  mustResetPassword: boolean;
  createdAt: Date;
  updatedAt: Date;
}

export interface RegisteredMerchantEmployee {
  employeeId: string;
  merchantId: string;
  externalEmployeeId: string;
  internalEmployeeId: string;
  role: MerchantEmployeeRole;
  status: MerchantActorStatus;
  displayName: string | null;
  phoneNumber: string | null;
  email: string | null;
}
