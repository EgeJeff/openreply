import { beforeEach, describe, expect, it, vi } from "vitest";

const mockPrisma = vi.hoisted(() => ({
  operationalEvent: { create: vi.fn() },
}));
vi.mock("@/lib/db/client", () => ({ prisma: mockPrisma }));

import {
  formatContextErrorReason,
  reportContextFailure,
  summarizeContextError,
} from "@/lib/instagram/context-failure";

beforeEach(() => {
  vi.clearAllMocks();
  vi.spyOn(console, "error").mockImplementation(() => {});
});

describe("context failure reporting", () => {
  it("keeps the error name and message", () => {
    expect(
      summarizeContextError(
        new Error("Unsupported state or unable to authenticate data")
      )
    ).toEqual({
      name: "Error",
      message: "Unsupported state or unable to authenticate data",
    });
  });

  it("masks token-like runs in the message", () => {
    const secretLike = "A".repeat(40);
    const summary = summarizeContextError(new TypeError(`bad ${secretLike}`));
    expect(summary.name).toBe("TypeError");
    expect(summary.message).not.toContain(secretLike);
    expect(summary.message).toContain("[redacted]");
  });

  it("formats a short reason for the DmLog row", () => {
    expect(
      formatContextErrorReason({ name: "Error", message: "x".repeat(10) })
    ).toBe("Error: xxxxxxxxxx");
  });

  it("logs to console and writes a WARNING OperationalEvent", async () => {
    mockPrisma.operationalEvent.create.mockResolvedValue({});
    await reportContextFailure({
      where: "DM Worker",
      workspaceId: "ws1",
      instagramAccountId: "acc1",
      error: new Error("boom"),
    });
    expect(console.error).toHaveBeenCalled();
    expect(mockPrisma.operationalEvent.create).toHaveBeenCalledWith({
      data: expect.objectContaining({
        workspaceId: "ws1",
        source: "WORKER",
        level: "WARNING",
        payload: expect.objectContaining({
          where: "DM Worker",
          instagramAccountId: "acc1",
          errorName: "Error",
          errorMessage: "boom",
        }),
      }),
    });
  });

  it("never throws when the event write fails", async () => {
    mockPrisma.operationalEvent.create.mockRejectedValue(new Error("db down"));
    await expect(
      reportContextFailure({
        where: "DM Worker",
        workspaceId: null,
        instagramAccountId: null,
        error: new Error("boom"),
      })
    ).resolves.toEqual({ name: "Error", message: "boom" });
  });
});
