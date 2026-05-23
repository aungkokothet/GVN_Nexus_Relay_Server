import { z } from "zod";
import { AppError } from "../../core/errors.js";
import type { MobileAppUserRepository } from "../../core/mobile-user/ports.js";
import { hashMobileAppUserPassword } from "./mobile-user-password.js";

const resetMobileAppUserPasswordInputSchema = z.object({
  userId: z.string().trim().min(1),
  newPassword: z.string().min(6),
});

export type ResetMobileAppUserPasswordInput = z.infer<
  typeof resetMobileAppUserPasswordInputSchema
>;

export const parseResetMobileAppUserPasswordInput = (input: unknown) =>
  resetMobileAppUserPasswordInputSchema.parse(input);

export class ResetMobileAppUserPassword {
  constructor(private readonly repository: MobileAppUserRepository) {}

  async execute(input: ResetMobileAppUserPasswordInput) {
    const user = await this.repository.findById(input.userId);

    if (!user) {
      throw new AppError({
        code: "NOT_FOUND",
        message: "Mobile user not found.",
        statusCode: 404,
      });
    }

    return this.repository.updatePasswordHash(
      input.userId,
      hashMobileAppUserPassword(input.newPassword),
    );
  }
}
