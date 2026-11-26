export async function register() {
  if (process.env.NEXT_RUNTIME === "nodejs") {
    // TEMPORARY: see lib/ops/encryption-key-fingerprint.ts.
    const { logEncryptionKeyFingerprint } = await import(
      "./lib/ops/encryption-key-fingerprint"
    );
    logEncryptionKeyFingerprint("web");
  }
}
