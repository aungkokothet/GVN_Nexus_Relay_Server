import { randomUUID } from "node:crypto";
import { prisma } from "./client.js";

interface StartMerchantCustomerBatchInput {
  merchantId: string;
  batchType: "EXPORT" | "IMPORT";
  source: string;
  fileName?: string | null;
  requestJson?: string | null;
}

interface CompleteMerchantCustomerBatchInput {
  batchId: string;
  customerCount: number;
  resultJson?: string | null;
}

interface FailMerchantCustomerBatchInput {
  batchId: string;
  resultJson?: string | null;
}

export class PrismaMerchantCustomerBatchRepository {
  async start(input: StartMerchantCustomerBatchInput) {
    const record = await prisma.merchantCustomerBatch.create({
      data: {
        id: randomUUID(),
        merchantId: input.merchantId,
        batchType: input.batchType,
        source: input.source,
        status: "PROCESSING",
        fileName: input.fileName ?? null,
        customerCount: 0,
        requestJson: input.requestJson ?? null,
        resultJson: null,
      },
    });

    return { id: record.id };
  }

  async complete(input: CompleteMerchantCustomerBatchInput) {
    await prisma.merchantCustomerBatch.update({
      where: { id: input.batchId },
      data: {
        status: "SUCCEEDED",
        customerCount: input.customerCount,
        resultJson: input.resultJson ?? null,
      },
    });
  }

  async fail(input: FailMerchantCustomerBatchInput) {
    await prisma.merchantCustomerBatch.update({
      where: { id: input.batchId },
      data: {
        status: "FAILED",
        resultJson: input.resultJson ?? null,
      },
    });
  }
}
