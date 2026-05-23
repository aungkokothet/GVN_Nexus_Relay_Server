import type { FastifyReply, FastifyRequest } from "fastify";
import { AppError } from "../../../../core/errors.js";

const internalDocsSessionCookieName = "internal_docs_auth";

const unauthorized = () =>
  new AppError({
    code: "UNAUTHORIZED",
    message: "Invalid admin authorization",
    statusCode: 401,
  });

const getAdminPassword = () => {
  const adminPassword = process.env.ADMIN_PASSWORD;
  if (!adminPassword) {
    throw new AppError({
      code: "UNKNOWN_ERROR",
      message: "ADMIN_PASSWORD is not configured",
      statusCode: 500,
    });
  }

  return adminPassword;
};

export const getExpectedAdminBearerToken = () => `Bearer ${getAdminPassword()}`;

const isValidAdminBasicAuth = (authorization?: string) => {
  if (!authorization?.startsWith("Basic ")) {
    return false;
  }

  const encodedCredentials = authorization.slice("Basic ".length).trim();

  try {
    const decodedCredentials = Buffer.from(encodedCredentials, "base64").toString(
      "utf8",
    );
    return decodedCredentials === `admin:${getAdminPassword()}`;
  } catch {
    return false;
  }
};

const parseCookies = (cookieHeader?: string) =>
  Object.fromEntries(
    (cookieHeader ?? "")
      .split(";")
      .map((entry) => entry.trim())
      .filter(Boolean)
      .map((entry) => {
        const separatorIndex = entry.indexOf("=");
        if (separatorIndex === -1) {
          return [entry, ""];
        }

        return [
          entry.slice(0, separatorIndex),
          decodeURIComponent(entry.slice(separatorIndex + 1)),
        ];
      }),
  );

const isValidInternalDocsSessionCookie = (cookieHeader?: string) => {
  const cookies = parseCookies(cookieHeader);
  return cookies[internalDocsSessionCookieName] === getAdminPassword();
};

const isValidAdminAuthorization = (
  authorization?: string,
  cookieHeader?: string,
) =>
  authorization === getExpectedAdminBearerToken() ||
  isValidAdminBasicAuth(authorization) ||
  isValidInternalDocsSessionCookie(cookieHeader);

export const assertAdminRequest = async (request: FastifyRequest) => {
  if (
    !isValidAdminAuthorization(
      request.headers.authorization,
      request.headers.cookie,
    )
  ) {
    throw unauthorized();
  }
};

export const assertAdminDocsAccess = async (
  request: FastifyRequest,
  reply: FastifyReply,
) => {
  const authorization = request.headers.authorization;
  const isAuthorized = isValidAdminAuthorization(
    authorization,
    request.headers.cookie,
  );

  if (!isAuthorized) {
    reply.header("WWW-Authenticate", 'Basic realm="Internal Swagger"');
    return reply.status(401).send({
      success: false,
      error: {
        code: "UNAUTHORIZED",
        message: "Invalid admin authorization for internal docs",
      },
    });
  }

  reply.header(
    "Set-Cookie",
    `${internalDocsSessionCookieName}=${encodeURIComponent(getAdminPassword())}; HttpOnly; Path=/; SameSite=Lax`,
  );
};

