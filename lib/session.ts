// Signed session cookie helpers.
// Uses the Web Crypto API so the same code runs in Node and in Edge middleware.

export const SESSION_COOKIE = "user_session";
export const SESSION_MAX_AGE = 60 * 60 * 24; // 24 hours, in seconds

export type SessionRole = "ADMIN" | "TEACHER" | "STUDENT" | "PARENT";

export interface SessionPayload {
  id: string;
  name: string;
  email: string;
  role: SessionRole;
  staffId?: string;
  studentId?: string;
  exp: number; // unix time in seconds
}

function getSecret(): string {
  const secret = process.env.AUTH_SECRET;
  const minLength = process.env.NODE_ENV === "production" ? 32 : 16;
  if (secret && secret.length >= minLength) return secret;
  if (process.env.NODE_ENV === "production") {
    throw new Error("AUTH_SECRET is missing or too short. Set a random value of 32+ characters.");
  }
  // Development only. Never use this value in production.
  return "dev-only-insecure-auth-secret-change-me";
}

function b64urlEncode(bytes: Uint8Array): string {
  let str = "";
  for (let i = 0; i < bytes.length; i++) str += String.fromCharCode(bytes[i]);
  return btoa(str).replace(/\+/g, "-").replace(/\//g, "_").replace(/=+$/, "");
}

function b64urlDecode(input: string): Uint8Array {
  const pad = input.length % 4 === 0 ? "" : "=".repeat(4 - (input.length % 4));
  const bin = atob(input.replace(/-/g, "+").replace(/_/g, "/") + pad);
  const out = new Uint8Array(bin.length);
  for (let i = 0; i < bin.length; i++) out[i] = bin.charCodeAt(i);
  return out;
}

function toArrayBuffer(bytes: Uint8Array): ArrayBuffer {
  const copy = new Uint8Array(bytes.byteLength);
  copy.set(bytes);
  return copy.buffer;
}

async function getKey(usage: KeyUsage[]): Promise<CryptoKey> {
  return crypto.subtle.importKey(
    "raw",
    toArrayBuffer(new TextEncoder().encode(getSecret())),
    { name: "HMAC", hash: "SHA-256" },
    false,
    usage
  );
}

export async function signSession(
  payload: Omit<SessionPayload, "exp">
): Promise<{ token: string; maxAge: number }> {
  const maxAge = SESSION_MAX_AGE;
  const fullPayload: SessionPayload = {
    ...payload,
    exp: Math.floor(Date.now() / 1000) + maxAge,
  };
  const body = b64urlEncode(new TextEncoder().encode(JSON.stringify(fullPayload)));
  const key = await getKey(["sign"]);
  const signature = await crypto.subtle.sign("HMAC", key, toArrayBuffer(new TextEncoder().encode(body)));
  return { token: `${body}.${b64urlEncode(new Uint8Array(signature))}`, maxAge };
}

export async function verifySession(token: string | undefined | null): Promise<SessionPayload | null> {
  try {
    if (!token) return null;
    const parts = token.split(".");
    if (parts.length !== 2) return null;
    const [body, sig] = parts;

    const key = await getKey(["verify"]);
    const valid = await crypto.subtle.verify(
      "HMAC",
      key,
      toArrayBuffer(b64urlDecode(sig)),
      toArrayBuffer(new TextEncoder().encode(body))
    );
    if (!valid) return null;

    const payload = JSON.parse(new TextDecoder().decode(b64urlDecode(body))) as SessionPayload;
    if (!payload || typeof payload.exp !== "number") return null;
    if (payload.exp < Math.floor(Date.now() / 1000)) return null;
    if (!payload.id || !payload.email || !payload.role) return null;

    return payload;
  } catch {
    return null;
  }
}

export const ROLE_HOME: Record<SessionRole, string> = {
  ADMIN: "/admin",
  TEACHER: "/teacher",
  STUDENT: "/student",
  PARENT: "/parent",
};
