import type { MerchantEmployeeCredential } from "../../../core/merchant/employee.js";
import type {
  CreateMerchantEmployeeCredentialRecord,
  MerchantEmployeeCredentialRepository,
} from "../../../core/merchant/ports.js";
import { prisma } from "./client.js";

const mapCredential = (credential: {
  employeeId: string;
  loginIdentifier: string;
  passwordHash: string;
  mustResetPassword: boolean;
  createdAt: Date;
  updatedAt: Date;
}): MerchantEmployeeCredential => ({
  ...credential,
});

export class PrismaMerchantEmployeeCredentialRepository
  implements MerchantEmployeeCredentialRepository
{
  async findByEmployeeId(
    employeeId: string,
  ): Promise<MerchantEmployeeCredential | null> {
    const credential = await prisma.merchantEmployeeCredential.findUnique({
      where: { employeeId },
    });

    return credential ? mapCredential(credential) : null;
  }

  async findByLoginIdentifier(
    loginIdentifier: string,
  ): Promise<MerchantEmployeeCredential | null> {
    const credential = await prisma.merchantEmployeeCredential.findUnique({
      where: { loginIdentifier },
    });

    return credential ? mapCredential(credential) : null;
  }

  async create(
    record: CreateMerchantEmployeeCredentialRecord,
  ): Promise<MerchantEmployeeCredential> {
    const credential = await prisma.merchantEmployeeCredential.create({
      data: record,
    });

    return mapCredential(credential);
  }

  async upsert(
    record: CreateMerchantEmployeeCredentialRecord,
  ): Promise<MerchantEmployeeCredential> {
    const credential = await prisma.merchantEmployeeCredential.upsert({
      where: { employeeId: record.employeeId },
      update: {
        loginIdentifier: record.loginIdentifier,
        passwordHash: record.passwordHash,
        mustResetPassword: record.mustResetPassword,
      },
      create: record,
    });

    return mapCredential(credential);
  }
}
