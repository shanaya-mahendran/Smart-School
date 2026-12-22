import { afterAll, afterEach, beforeEach, describe, expect, it, jest } from "@jest/globals";
import { ROLE_HOME, SESSION_MAX_AGE, signSession, verifySession } from "@/lib/session";

const ORIGINAL_ENV = { ...process.env };

const user = {
  id: "user-1",
  name: "Invented Tester",
  email: "tester@testschool.example",
  role: "TEACHER" as const,
};

function setEnv(patch: Record<string, string | undefined>) {
  for (const [key, value] of Object.entries(patch)) {
    if (value === undefined) delete process.env[key];
    else process.env[key] = value;
  }
}

describe("session token signing and verification", () => {
  beforeEach(() => {
    setEnv({ NODE_ENV: "test", AUTH_SECRET: "unit-test-secret-long-enough-123456" });
  });

  afterEach(() => {
    jest.restoreAllMocks();
    setEnv({ NODE_ENV: ORIGINAL_ENV.NODE_ENV, AUTH_SECRET: ORIGINAL_ENV.AUTH_SECRET });
  });

  afterAll(() => {
    setEnv({ NODE_ENV: ORIGINAL_ENV.NODE_ENV, AUTH_SECRET: ORIGINAL_ENV.AUTH_SECRET });
  });

  it("signs and verifies a session token with a 24 hour lifetime", async () => {
    const { token, maxAge } = await signSession(user);
    expect(maxAge).toBe(SESSION_MAX_AGE);
    expect(SESSION_MAX_AGE).toBe(86400);
    expect(token.split(".")).toHaveLength(2);

    const payload = await verifySession(token);
    expect(payload).toMatchObject(user);
    expect(payload?.exp).toBeGreaterThan(Math.floor(Date.now() / 1000));
    expect(payload?.exp).toBeLessThanOrEqual(Math.floor(Date.now() / 1000) + SESSION_MAX_AGE);
  });

  it("returns null for missing, empty, or malformed tokens", async () => {
    expect(await verifySession(undefined)).toBeNull();
    expect(await verifySession(null)).toBeNull();
    expect(await verifySession("")).toBeNull();
    expect(await verifySession("not-a-token")).toBeNull();
    expect(await verifySession("a.b.c")).toBeNull();
    expect(await verifySession("a.b")).toBeNull();
  });

  it("rejects a token with a changed body or signature", async () => {
    const { token } = await signSession(user);
    const [body, sig] = token.split(".");
    const tamperedBody = Buffer.from(
      JSON.stringify({ ...user, role: "ADMIN", exp: Math.floor(Date.now() / 1000) + 3600 })
    ).toString("base64url");
    expect(await verifySession(`${tamperedBody}.${sig}`)).toBeNull();
    const tamperedSig = sig.slice(0, -1) + (sig.endsWith("A") ? "B" : "A");
    expect(await verifySession(`${body}.${tamperedSig}`)).toBeNull();
  });

  it("rejects a token signed with a different secret", async () => {
    const { token } = await signSession(user);
    process.env.AUTH_SECRET = "another-secret-long-enough-999999999";
    expect(await verifySession(token)).toBeNull();
  });

  it("rejects an expired token", async () => {
    const now = Date.now();
    const spy = jest.spyOn(Date, "now").mockReturnValue(now);
    const { token } = await signSession(user);
    spy.mockReturnValue(now + (SESSION_MAX_AGE + 10) * 1000);
    expect(await verifySession(token)).toBeNull();
  });

  it("throws in production when AUTH_SECRET is missing or too short", async () => {
    setEnv({ NODE_ENV: "production", AUTH_SECRET: "short" });
    await expect(signSession(user)).rejects.toThrow(/AUTH_SECRET is missing or too short/);
    setEnv({ NODE_ENV: "production", AUTH_SECRET: "" });
    await expect(signSession(user)).rejects.toThrow(/AUTH_SECRET is missing or too short/);
  });

  it("works in production with a 32+ character secret", async () => {
    setEnv({ NODE_ENV: "production", AUTH_SECRET: "thirty-two-character-secret-value!" });
    const { token } = await signSession(user);
    expect(await verifySession(token)).toMatchObject(user);
  });

  it("maps each role to its home route", () => {
    expect(ROLE_HOME).toEqual({
      ADMIN: "/admin",
      TEACHER: "/teacher",
      STUDENT: "/student",
      PARENT: "/parent",
    });
  });
});
