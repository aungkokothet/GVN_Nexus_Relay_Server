import { randomUUID } from "node:crypto";
import type { MerchantCustomer } from "../../../core/merchant/customer.js";
import type {
  MerchantCustomerRepository,
  UpsertMerchantCustomerRecord,
} from "../../../core/merchant/ports.js";
import { prisma } from "./client.js";

const mapMerchantCustomer = (customer: {
  id: string;
  merchantId: string;
  externalCustomerId: string;
  internalUserId: string;
  displayName: string | null;
  phoneNumber: string | null;
  email: string | null;
  status: "ACTIVE" | "SUSPENDED" | "DELETED";
  metadataJson: string | null;
  createdAt: Date;
  updatedAt: Date;
}): MerchantCustomer => ({
  ...customer,
});

export class PrismaMerchantCustomerRepository
  implements MerchantCustomerRepository
{
  async upsert(
    record: UpsertMerchantCustomerRecord,
  ): Promise<MerchantCustomer> {
    const customer = await prisma.merchantCustomer.upsert({
      where: {
        merchantId_externalCustomerId: {
          merchantId: record.merchantId,
          externalCustomerId: record.externalCustomerId,
        },
      },
      update: {
        displayName: record.displayName,
        phoneNumber: record.phoneNumber,
        email: record.email,
        metadataJson: record.metadataJson,
      },
      create: {
        id: randomUUID(),
        merchantId: record.merchantId,
        externalCustomerId: record.externalCustomerId,
        internalUserId: record.internalUserId,
        displayName: record.displayName,
        phoneNumber: record.phoneNumber,
        email: record.email,
        metadataJson: record.metadataJson,
      },
    });

    return mapMerchantCustomer(customer);
  }

  async findAllByMerchantId(merchantId: string): Promise<MerchantCustomer[]> {
    const customers = await prisma.merchantCustomer.findMany({
      where: { merchantId },
      orderBy: { createdAt: "desc" },
    });

    return customers.map(mapMerchantCustomer);
  }

  async findById(id: string): Promise<MerchantCustomer | null> {
    const customer = await prisma.merchantCustomer.findUnique({
      where: { id },
    });

    return customer ? mapMerchantCustomer(customer) : null;
  }

  async findByMerchantAndId(
    merchantId: string,
    customerId: string,
  ): Promise<MerchantCustomer | null> {
    const customer = await prisma.merchantCustomer.findFirst({
      where: {
        id: customerId,
        merchantId,
      },
    });

    return customer ? mapMerchantCustomer(customer) : null;
  }


  async findByMerchantAndExternalCustomerId(
    merchantId: string,
    externalCustomerId: string,
  ): Promise<MerchantCustomer | null> {
    const customer = await prisma.merchantCustomer.findFirst({
      where: {
        merchantId,
        externalCustomerId,
      },
    });

    return customer ? mapMerchantCustomer(customer) : null;
  }
  async findByMerchantAndInternalUserId(
    merchantId: string,
    internalUserId: string,
  ): Promise<MerchantCustomer | null> {
    const customer = await prisma.merchantCustomer.findFirst({
      where: {
        merchantId,
        internalUserId,
      },
    });

    return customer ? mapMerchantCustomer(customer) : null;
  }

  async update(record: {
    id: string;
    displayName?: string | null;
    phoneNumber?: string | null;
    email?: string | null;
    status?: "ACTIVE" | "SUSPENDED" | "DELETED";
    metadataJson?: string | null;
  }): Promise<MerchantCustomer> {
    const customer = await prisma.merchantCustomer.update({
      where: { id: record.id },
      data: {
        displayName: record.displayName,
        phoneNumber: record.phoneNumber,
        email: record.email,
        status: record.status,
        metadataJson: record.metadataJson,
      },
    });

    return mapMerchantCustomer(customer);
  }
}

