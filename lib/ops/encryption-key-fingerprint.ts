import { createHash } from "node:crypto";

// TEMPORARY: diagnostics for comparing ENCRYPTION_KEY across the web and the
// worker without revealing it. Logs only lengths and the first 8 hex chars of
// the SHA-256 of the trimmed value (the key the app actually uses). Remove once
// the "Failed to decrypt Instagram access token" investigation is closed.
let logged = false;

export function logEncryptionKeyFingerprint(processName: string): void {
  if (logged) return;
  logged = true;

  const raw = process.env.ENCRYPTION_KEY;
  if (!raw) {
    console.log(`[${processName}] ENCRYPTION_KEY fingerprint: missing`);
    return;
  }
  const trimmed = raw.trim();
  const sha256Prefix = createHash("sha256")
    .update(trimmed, "utf8")
    .digest("hex")
    .slice(0, 8);
  console.log(`[${processName}] ENCRYPTION_KEY fingerprint:`, {
    rawLength: raw.length,
    trimmedLength: trimmed.length,
    sha256Prefix,
  });
}
