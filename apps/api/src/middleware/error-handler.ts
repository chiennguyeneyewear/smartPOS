import type { FastifyError, FastifyReply, FastifyRequest } from "fastify";
import { ZodError } from "zod";

const DB_UNAVAILABLE_CODES = new Set(["P1001", "P1002", "P1008", "P1017", "P2024"]);

// Connection failures and plan/quota limits (e.g. Neon "exceeded the quota")
// surface as Prisma errors; report them as 503 so clients can tell an outage
// apart from a bug instead of seeing a generic 500.
function isDatabaseUnavailable(error: Error): boolean {
  if (!error.name?.startsWith("PrismaClient")) return false;
  if (error.name === "PrismaClientInitializationError") return true;
  const code = (error as { code?: string }).code;
  if (code && DB_UNAVAILABLE_CODES.has(code)) return true;
  return /quota|Error querying the database|Can't reach database|Connection terminated/i.test(error.message);
}

export function errorHandler(error: FastifyError | ZodError, request: FastifyRequest, reply: FastifyReply) {
  if (isDatabaseUnavailable(error)) {
    request.log.error(error);
    return reply.code(503).send({
      error: "DatabaseUnavailable",
      message: "Cơ sở dữ liệu tạm thời không khả dụng. Vui lòng thử lại sau.",
    });
  }

  if (error instanceof ZodError) {
    return reply.code(400).send({
      error: "ValidationError",
      message: "Dữ liệu không hợp lệ",
      details: error.flatten(),
    });
  }

  const statusCode = "statusCode" in error && error.statusCode ? error.statusCode : 500;

  if (statusCode >= 500) {
    request.log.error(error);
  }

  return reply.code(statusCode).send({
    error: error.name ?? "InternalServerError",
    message: statusCode >= 500 ? "Đã xảy ra lỗi hệ thống" : error.message,
  });
}
