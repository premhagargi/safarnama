/**
 * AWS Signature Version 4, the request signing that Cloudflare R2's S3 API
 * accepts. Written here instead of pulling in the AWS SDK (several MB) for two
 * calls: a presigned upload URL and a HEAD check.
 */
import crypto from "crypto";

export type Credentials = { accessKeyId: string; secretAccessKey: string };

const hmac = (key: crypto.BinaryLike, data: string) => crypto.createHmac("sha256", key).update(data).digest();
const sha256Hex = (data: string) => crypto.createHash("sha256").update(data).digest("hex");

/** RFC 3986 encoding, as S3 expects (encodeURIComponent leaves !'()* alone). */
export function uriEncode(s: string, keepSlash = false): string {
  const out = encodeURIComponent(s).replace(/[!'()*]/g, (c) => `%${c.charCodeAt(0).toString(16).toUpperCase()}`);
  return keepSlash ? out.replace(/%2F/g, "/") : out;
}

export function amzDate(d: Date): { full: string; day: string } {
  const full = d.toISOString().replace(/[-:]/g, "").replace(/\.\d{3}/, "");
  return { full, day: full.slice(0, 8) };
}

function signingKey(secret: string, day: string, region: string, service: string): Buffer {
  return hmac(hmac(hmac(hmac(`AWS4${secret}`, day), region), service), "aws4_request");
}

function canonicalQuery(query: Record<string, string>): string {
  return Object.keys(query)
    .sort()
    .map((k) => `${uriEncode(k)}=${uriEncode(query[k])}`)
    .join("&");
}

type SignInput = {
  method: string;
  host: string;
  /** Already-encoded path, e.g. "/bucket/folder/file.jpg". */
  path: string;
  query?: Record<string, string>;
  /** Lower-case names. `host` is added for you. */
  headers?: Record<string, string>;
  payloadHash?: string;
  region: string;
  service: string;
  now: Date;
  credentials: Credentials;
};

function sign({ method, host, path, query = {}, headers = {}, payloadHash = "UNSIGNED-PAYLOAD", region, service, now, credentials }: SignInput) {
  const { full, day } = amzDate(now);
  const all: Record<string, string> = { ...headers, host };
  const names = Object.keys(all).map((h) => h.toLowerCase()).sort();
  const canonicalHeaders = names.map((h) => `${h}:${String(all[h]).trim().replace(/\s+/g, " ")}\n`).join("");
  const signedHeaders = names.join(";");
  const canonicalRequest = [method, path, canonicalQuery(query), canonicalHeaders, signedHeaders, payloadHash].join("\n");
  const scope = `${day}/${region}/${service}/aws4_request`;
  const stringToSign = ["AWS4-HMAC-SHA256", full, scope, sha256Hex(canonicalRequest)].join("\n");
  const signature = hmac(signingKey(credentials.secretAccessKey, day, region, service), stringToSign).toString("hex");
  return { signature, signedHeaders, scope, full };
}

/** A URL that lets whoever holds it make exactly this request until it expires. */
export function presignUrl(input: Omit<SignInput, "query"> & { expiresSeconds: number; query?: Record<string, string> }): string {
  const { full, day } = amzDate(input.now);
  const names = Object.keys({ ...input.headers, host: input.host }).map((h) => h.toLowerCase()).sort();
  const query: Record<string, string> = {
    ...input.query,
    "X-Amz-Algorithm": "AWS4-HMAC-SHA256",
    "X-Amz-Credential": `${input.credentials.accessKeyId}/${day}/${input.region}/${input.service}/aws4_request`,
    "X-Amz-Date": full,
    "X-Amz-Expires": String(input.expiresSeconds),
    "X-Amz-SignedHeaders": names.join(";"),
  };
  const { signature } = sign({ ...input, query });
  return `https://${input.host}${input.path}?${canonicalQuery(query)}&X-Amz-Signature=${signature}`;
}

/** Headers for a request signed in the Authorization header. */
export function signedHeaders(input: SignInput): Record<string, string> {
  const payloadHash = input.payloadHash ?? "UNSIGNED-PAYLOAD";
  const { full } = amzDate(input.now);
  const headers = { ...input.headers, "x-amz-date": full, "x-amz-content-sha256": payloadHash };
  const { signature, signedHeaders: sh, scope } = sign({ ...input, headers, payloadHash });
  return {
    ...headers,
    authorization: `AWS4-HMAC-SHA256 Credential=${input.credentials.accessKeyId}/${scope}, SignedHeaders=${sh}, Signature=${signature}`,
  };
}
