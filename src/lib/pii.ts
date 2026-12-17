/**
 * Encryption for ID numbers and passport scans (AES-256-GCM). The key lives in
 * PII_KEY (32 random bytes, base64) and nowhere in the database, so a copy of
 * the database alone reveals nothing. `context` ties a value to its owner:
 * moved to another row, it won't open.
 */
import crypto from "crypto";

const VERSION = 1;

function key(): Buffer | null {
  const k = Buffer.from(process.env.PII_KEY?.trim() ?? "", "base64");
  return k.length === 32 ? k : null;
}

export const piiReady = () => key() !== null;

/** version (1 byte) · iv (12) · tag (16) · ciphertext */
export function seal(plain: Buffer, context: string): Buffer<ArrayBuffer> {
  const k = key();
  if (!k) throw new Error("PII_KEY is not set");
  const iv = crypto.randomBytes(12);
  const c = crypto.createCipheriv("aes-256-gcm", k, iv);
  c.setAAD(Buffer.from(context));
  const body = Buffer.concat([c.update(plain), c.final()]);
  return Buffer.concat([Buffer.from([VERSION]), iv, c.getAuthTag(), body]) as Buffer<ArrayBuffer>;
}

export function open(sealed: Uint8Array, context: string): Buffer {
  const k = key();
  if (!k) throw new Error("PII_KEY is not set");
  const b = Buffer.from(sealed);
  if (b[0] !== VERSION) throw new Error("Unknown encryption version");
  const d = crypto.createDecipheriv("aes-256-gcm", k, b.subarray(1, 13));
  d.setAAD(Buffer.from(context));
  d.setAuthTag(b.subarray(13, 29));
  return Buffer.concat([d.update(b.subarray(29)), d.final()]);
}

const PREFIX = "enc1:";
export const sealText = (text: string, context: string) => PREFIX + seal(Buffer.from(text), context).toString("base64");
/** Values saved before encryption existed come back as they are. */
export const openText = (value: string, context: string) =>
  value.startsWith(PREFIX) ? open(Buffer.from(value.slice(PREFIX.length), "base64"), context).toString() : value;

export const last4 = (value: string) => value.replace(/\s+/g, "").slice(-4);
