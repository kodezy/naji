import { Prisma } from "@naji/database";
import { type ArgumentsHost, HttpException, Logger, NotFoundException } from "@nestjs/common";
import { describe, expect, it, vi } from "vitest";

import { AppError, rateLimited } from "../app-error.js";
import { HttpErrorFilter } from "../http-error.filter.js";

function run(exception: unknown) {
  const json = vi.fn();
  const status = vi.fn(() => ({ json }));
  const host = { switchToHttp: () => ({ getResponse: () => ({ status }) }) } as unknown as ArgumentsHost;

  new HttpErrorFilter().catch(exception, host);

  return { status, json };
}

describe("HttpErrorFilter", () => {
  it("maps AppError to its status and body", () => {
    const { status, json } = run(new AppError(409, "CONFLICT", "Taken", { field: "name" }));

    expect(status).toHaveBeenCalledWith(409);
    expect(json).toHaveBeenCalledWith({ code: "CONFLICT", message: "Taken", details: { field: "name" } });
  });

  it("maps HttpException to code and message", () => {
    const { status, json } = run(new NotFoundException("Cannot GET /x"));

    expect(status).toHaveBeenCalledWith(404);
    expect(json).toHaveBeenCalledWith({ code: "NOT_FOUND", message: "Cannot GET /x" });
  });

  it("maps a record that is already gone to NOT_FOUND", () => {
    const { status, json } = run(
      new Prisma.PrismaClientKnownRequestError("No record was found", { code: "P2025", clientVersion: "test" }),
    );

    expect(status).toHaveBeenCalledWith(404);
    expect(json).toHaveBeenCalledWith({ code: "NOT_FOUND", message: "Resource not found" });
  });

  it("maps a 429 AppError to RATE_LIMITED", () => {
    const { status, json } = run(rateLimited());

    expect(status).toHaveBeenCalledWith(429);
    expect(json).toHaveBeenCalledWith({ code: "RATE_LIMITED", message: "Too many requests" });
  });

  it("maps a 429 HttpException to RATE_LIMITED", () => {
    const { status, json } = run(new HttpException("x", 429));

    expect(status).toHaveBeenCalledWith(429);
    expect(json).toHaveBeenCalledWith({ code: "RATE_LIMITED", message: "Too many requests" });
  });

  it("hides unexpected errors behind a 500", () => {
    const logSpy = vi.spyOn(Logger.prototype, "error").mockImplementation(() => undefined);
    const { status, json } = run(new Error("x"));

    expect(status).toHaveBeenCalledWith(500);
    expect(json).toHaveBeenCalledWith({ code: "INTERNAL_ERROR", message: "Unexpected error" });
    expect(JSON.stringify(json.mock.calls)).not.toContain('"x"');
    logSpy.mockRestore();
  });
});
