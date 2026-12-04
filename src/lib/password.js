import crypto from "crypto";

export function hashSecret(plain) {
  const salt = crypto.randomBytes(16).toString("hex");
  const derived = crypto.scryptSync(String(plain), salt, 64).toString("hex");
  return `scrypt$${salt}$${derived}`;
}

export function verifySecret(plain, stored) {
  if (!plain || !stored) return false;
  const str = String(stored);
  const input = String(plain);

  if (str.startsWith("scrypt$")) {
    const parts = str.split("$");
    if (parts.length !== 3) return false;
    const [, salt, keyHex] = parts;
    const keyBuf = Buffer.from(keyHex, "hex");
    const derivedBuf = crypto.scryptSync(input, salt, 64);
    if (keyBuf.length !== derivedBuf.length) return false;
    return crypto.timingSafeEqual(keyBuf, derivedBuf);
  }

  // Legacy SHA-256 hex fallback
  if (/^[a-f0-9]{64}$/i.test(str)) {
    const sha = crypto.createHash("sha256").update(input).digest("hex");
    return sha.toLowerCase() === str.toLowerCase();
  }

  // Legacy plaintext fallback
  return input === str;
}
