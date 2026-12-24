import { createHash, createHmac, randomBytes, scrypt as scryptCb, timingSafeEqual } from "node:crypto";
import { promisify } from "node:util";

const scrypt = promisify(scryptCb) as (p: string, s: Buffer, len: number) => Promise<Buffer>;

function secret() {
  const s = process.env.APP_SECRET;
  if (!s || s.length < 32) throw new Error("APP_SECRET must be set to at least 32 random characters.");
  return s;
}

export const randomToken = (bytes = 32) => randomBytes(bytes).toString("base64url");
export const sha256 = (v: string) => createHash("sha256").update(v).digest("hex");
export const hmac = (v: string) => createHmac("sha256", secret()).update(v).digest("base64url");

export async function hashPassword(password: string) {
  const salt = randomBytes(16);
  return `${salt.toString("hex")}:${(await scrypt(password, salt, 64)).toString("hex")}`;
}

export async function verifyPassword(password: string, stored: string) {
  const [salt, hash] = stored.split(":");
  const actual = await scrypt(password, Buffer.from(salt, "hex"), 64);
  const expected = Buffer.from(hash, "hex");
  return actual.length === expected.length && timingSafeEqual(actual, expected);
}

/** Tamper-proof, expiring payload. `purpose` stops a token made for one thing being used for another. */
export function sign(purpose: string, payload: unknown, ttlSeconds: number) {
  const body = Buffer.from(JSON.stringify({ p: payload, e: Date.now() + ttlSeconds * 1000, i: Date.now() })).toString("base64url");
  return `${body}.${hmac(`${purpose}.${body}`)}`;
}

export function unsign<T>(purpose: string, token: string | undefined | null): { payload: T; issuedAt: number } | null {
  if (!token) return null;
  const [body, mac] = token.split(".");
  if (!body || !mac) return null;
  const a = Buffer.from(mac);
  const b = Buffer.from(hmac(`${purpose}.${body}`));
  if (a.length !== b.length || !timingSafeEqual(a, b)) return null;
  const { p, e, i } = JSON.parse(Buffer.from(body, "base64url").toString());
  return Date.now() > e ? null : { payload: p as T, issuedAt: i };
}
