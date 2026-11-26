import { prisma } from "@/lib/db/client";

// Long runs of token-like characters (base64, base64url, hex) are masked so an
// error message that happens to echo a ciphertext or token never reaches logs.
const SECRET_LIKE = /[A-Za-z0-9+/=_-]{32,}/g;
const MAX_MESSAGE_LENGTH = 200;

export type ContextErrorSummary = { name: string; message: string };

/**
 * Name and message of a createInstagramContext failure, safe to log: secret-
 * looking runs are masked and the message is truncated.
 */
export function summarizeContextError(error: unknown): ContextErrorSummary {
  const name = error instanceof Error ? error.name : typeof error;
  const raw = error instanceof Error ? error.message : String(error);
  const masked = raw.replace(SECRET_LIKE, "[redacted]");
  const message =
    masked.length > MAX_MESSAGE_LENGTH
      ? `${masked.slice(0, MAX_MESSAGE_LENGTH)}…`
      : masked;
  return { name, message };
}

/** Short reason appended to the DmLog error message. */
export function formatContextErrorReason(summary: ContextErrorSummary): string {
  const short =
    summary.message.length > 80
      ? `${summary.message.slice(0, 80)}…`
      : summary.message;
  return `${summary.name}: ${short}`;
}

/**
 * Record why createInstagramContext failed: console.error plus a WARNING
 * OperationalEvent. Never throws, so a logging failure cannot change the
 * caller's control flow. Returns the summary for the caller's own log row.
 */
export async function reportContextFailure(input: {
  where: string;
  workspaceId: string | null;
  instagramAccountId: string | null;
  error: unknown;
}): Promise<ContextErrorSummary> {
  const summary = summarizeContextError(input.error);
  console.error(
    `[${input.where}] createInstagramContext failed:`,
    `${summary.name}: ${summary.message}`,
    { instagramAccountId: input.instagramAccountId }
  );
  try {
    await prisma.operationalEvent.create({
      data: {
        workspaceId: input.workspaceId,
        source: "WORKER",
        level: "WARNING",
        message: "Failed to create Instagram context",
        payload: {
          where: input.where,
          instagramAccountId: input.instagramAccountId,
          errorName: summary.name,
          errorMessage: summary.message,
        },
      },
    });
  } catch {
    // Logging is best effort.
  }
  return summary;
}
