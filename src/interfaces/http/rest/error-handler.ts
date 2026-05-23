import type { FastifyInstance, FastifyReply, FastifyRequest } from "fastify";
import { AppError, fail } from "../../../core/errors.js";

export const registerErrorHandler = (app: FastifyInstance) => {
  app.setErrorHandler(
    (error: unknown, _request: FastifyRequest, reply: FastifyReply) => {
      if (error instanceof AppError) {
        return reply
          .status(error.statusCode)
          .send(
            fail({
              code: error.code,
              message: error.message,
              details: error.details,
            }),
          );
      }

      app.log.error(error);

      return reply.status(500).send(
        fail({
          code: "UNKNOWN_ERROR",
          message: "Unexpected server error",
        }),
      );
    },
  );
};

