import { randomUUID } from "node:crypto";
import type {
  MerchantEmployee,
  MerchantEmployeeRole,
} from "../../../core/merchant/employee.js";
import type {
  MerchantEmployeeRepository,
  UpsertMerchantEmployeeRecord,
} from "../../../core/merchant/ports.js";
import { prisma } from "./client.js";

const mapMerchantEmployee = (employee: {
  id: string;
  merchantId: string;
  externalEmployeeId: string;
  internalEmployeeId: string;
  role: MerchantEmployeeRole;
  displayName: string | null;
  phoneNumber: string | null;
  email: string | null;
  status: "ACTIVE" | "SUSPENDED" | "DELETED";
  metadataJson: string | null;
  createdAt: Date;
  updatedAt: Date;
}): MerchantEmployee => ({
  ...employee,
});

export class PrismaMerchantEmployeeRepository
  implements MerchantEmployeeRepository
{
  async upsert(
    record: UpsertMerchantEmployeeRecord,
  ): Promise<MerchantEmployee> {
    const employee = await prisma.merchantEmployee.upsert({
      where: {
        merchantId_externalEmployeeId: {
          merchantId: record.merchantId,
          externalEmployeeId: record.externalEmployeeId,
        },
      },
      update: {
        role: record.role,
        displayName: record.displayName,
        phoneNumber: record.phoneNumber,
        email: record.email,
        metadataJson: record.metadataJson,
      },
      create: {
        id: randomUUID(),
        merchantId: record.merchantId,
        externalEmployeeId: record.externalEmployeeId,
        internalEmployeeId: record.internalEmployeeId,
        role: record.role,
        displayName: record.displayName,
        phoneNumber: record.phoneNumber,
        email: record.email,
        metadataJson: record.metadataJson,
      },
    });

    return mapMerchantEmployee(employee);
  }

  async findById(employeeId: string): Promise<MerchantEmployee | null> {
    const employee = await prisma.merchantEmployee.findUnique({
      where: { id: employeeId },
    });

    return employee ? mapMerchantEmployee(employee) : null;
  }

  async findByMerchantAndExternalEmployeeId(
    merchantId: string,
    externalEmployeeId: string,
  ): Promise<MerchantEmployee | null> {
    const employee = await prisma.merchantEmployee.findUnique({
      where: {
        merchantId_externalEmployeeId: {
          merchantId,
          externalEmployeeId,
        },
      },
    });

    return employee ? mapMerchantEmployee(employee) : null;
  }

  async findAllByMerchantId(merchantId: string): Promise<MerchantEmployee[]> {
    const employees = await prisma.merchantEmployee.findMany({
      where: { merchantId },
      orderBy: { createdAt: "desc" },
    });

    return employees.map(mapMerchantEmployee);
  }

  async create(record: UpsertMerchantEmployeeRecord): Promise<MerchantEmployee> {
    const employee = await prisma.merchantEmployee.create({
      data: {
        id: randomUUID(),
        merchantId: record.merchantId,
        externalEmployeeId: record.externalEmployeeId,
        internalEmployeeId: record.internalEmployeeId,
        role: record.role,
        displayName: record.displayName,
        phoneNumber: record.phoneNumber,
        email: record.email,
        metadataJson: record.metadataJson,
      },
    });

    return mapMerchantEmployee(employee);
  }

  async update(record: {
    id: string;
    displayName?: string | null;
    phoneNumber?: string | null;
    email?: string | null;
    role?: MerchantEmployeeRole;
    status?: "ACTIVE" | "SUSPENDED" | "DELETED";
    metadataJson?: string | null;
  }): Promise<MerchantEmployee> {
    const employee = await prisma.merchantEmployee.update({
      where: { id: record.id },
      data: {
        displayName: record.displayName,
        phoneNumber: record.phoneNumber,
        email: record.email,
        role: record.role,
        status: record.status,
        metadataJson: record.metadataJson,
      },
    });

    return mapMerchantEmployee(employee);
  }
}
