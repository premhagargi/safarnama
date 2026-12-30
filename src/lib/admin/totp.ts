/**
 * Two-step sign-in for staff: the six-digit codes an authenticator app shows
 * (Google Authenticator, Microsoft Authenticator, 1Password). RFC 6238 with the
 * defaults every app uses: SHA-1, 30-second steps, six digits. The secret is kept
 * encrypted with PII_KEY, and a code works once.
 */
import crypto from "crypto";
import type { PrismaClient } from "@prisma/client";
import { openText, piiReady, sealText } from "@/lib/pii";

const STEP_SECONDS = 30;
const ALPHABET = "ABCDEFGHIJKLMNOPQRSTUVWXYZ234567";
const CONTEXT = "staff-totp";

export function base32Encode(buf: Buffer): string {
  let bits = 0;
  let value = 0;
  let out = "";
  for (const byte of buf) {
    value = (value << 8) | byte;
    bits += 8;
    while (bits >= 5) {
      out += ALPHABET[(value >>> (bits - 5)) & 31];
      bits -= 5;
    }
  }
  if (bits > 0) out += ALPHABET[(value << (5 - bits)) & 31];
  return out;
}

export function base32Decode(text: string): Buffer {
  const clean = text.toUpperCase().replace(/[\s=-]/g, "");
  let bits = 0;
  let value = 0;
  const out: number[] = [];
  for (const ch of clean) {
    const i = ALPHABET.indexOf(ch);
    if (i < 0) throw new Error("Not base32");
    value = (value << 5) | i;
    bits += 5;
    if (bits >= 8) {
      out.push((value >>> (bits - 8)) & 255);
      bits -= 8;
    }
  }
  return Buffer.from(out);
}

export const newSecret = () => base32Encode(crypto.randomBytes(20));
export const stepAt = (ms: number) => Math.floor(ms / 1000 / STEP_SECONDS);

export function codeAt(secret: string, step: number): string {
  const counter = Buffer.alloc(8);
  counter.writeBigUInt64BE(BigInt(step));
  const mac = crypto.createHmac("sha1", base32Decode(secret)).update(counter).digest();
  const offset = mac[mac.length - 1] & 15;
  const n = ((mac[offset] & 127) << 24) | (mac[offset + 1] << 16) | (mac[offset + 2] << 8) | mac[offset + 3];
  return String(n % 1_000_000).padStart(6, "0");
}

/** The step the code belongs to, allowing one step either side for a slow phone clock; null if wrong. */
export function matchStep(secret: string, code: string, now = Date.now()): number | null {
  const typed = code.replace(/\D/g, "");
  if (typed.length !== 6) return null;
  const here = stepAt(now);
  for (const step of [here, here - 1, here + 1]) {
    const expected = codeAt(secret, step);
    if (crypto.timingSafeEqual(Buffer.from(expected), Buffer.from(typed))) return step;
  }
  return null;
}

export function otpauthUri(secret: string, email: string): string {
  const label = encodeURIComponent(`One X Destiny CRM:${email}`);
  return `otpauth://totp/${label}?secret=${secret}&issuer=${encodeURIComponent("One X Destiny CRM")}&algorithm=SHA1&digits=6&period=${STEP_SECONDS}`;
}

export const sealSecret = (secret: string) => sealText(secret, CONTEXT);
export const openSecret = (stored: string) => openText(stored, CONTEXT);
export const totpCanStart = piiReady;

const isMissing = (e: unknown) => (e as { code?: string })?.code === "P2021" || /does not exist/i.test(String((e as Error)?.message ?? ""));

/** The staff member's turned-on two-step sign-in, or null (none, or the table isn't there yet). */
export async function activeTotp(prisma: PrismaClient, userId: string) {
  try {
    const row = await prisma.staffTotp.findUnique({ where: { userId } });
    return row?.enabledAt ? row : null;
  } catch (e) {
    if (isMissing(e)) return null;
    throw e;
  }
}

/**
 * Checks a code and spends it: the same code (or an older one) never works twice,
 * even on two servers at once, because the step only moves forward in one update.
 */
export async function spendCode(prisma: PrismaClient, userId: string, secret: string, code: string): Promise<boolean> {
  const step = matchStep(secret, code);
  if (step === null) return false;
  const res = await prisma.staffTotp.updateMany({
    where: { userId, OR: [{ lastStep: null }, { lastStep: { lt: step } }] },
    data: { lastStep: step },
  });
  return res.count === 1;
}
