import { afterAll, beforeAll, describe, expect, it } from "@jest/globals";
import { NextRequest } from "next/server";
import { middleware, config } from "@/middleware";
import { signSession, type SessionRole } from "@/lib/session";

const ORIGINAL_SECRET = process.env.AUTH_SECRET;

async function tokenFor(role: SessionRole) {
  const { token } = await signSession({
    id: `user-${role.toLowerCase()}`,
    name: `${role} Test`,
    email: `${role.toLowerCase()}@testschool.example`,
    role,
  });
  return token;
}

function request(path: string, token?: string) {
  return new NextRequest(`http://127.0.0.1:3000${path}`, {
    headers: token ? { cookie: `user_session=${token}` } : {},
  });
}

function locationPath(res: Response) {
  const location = res.headers.get("location");
  return location ? new URL(location).pathname : null;
}

describe("middleware route guards", () => {
  beforeAll(() => {
    process.env.AUTH_SECRET = "middleware-test-secret-long-enough-1234";
  });
  afterAll(() => {
    process.env.AUTH_SECRET = ORIGINAL_SECRET;
  });

  it("redirects unauthenticated requests to protected routes to /login", async () => {
    for (const path of ["/admin", "/admin/assessment", "/teacher", "/student", "/parent", "/parent/progress"]) {
      const res = await middleware(request(path));
      expect(res.status).toBe(307);
      expect(locationPath(res)).toBe("/login");
    }
  });

  it("allows /login without a session and redirects logged in users to their home", async () => {
    const anon = await middleware(request("/login"));
    expect(anon.headers.get("x-middleware-next")).toBe("1");

    for (const role of ["ADMIN", "TEACHER", "STUDENT", "PARENT"] as SessionRole[]) {
      const token = await tokenFor(role);
      const res = await middleware(request("/login", token));
      expect(res.status).toBe(307);
      expect(locationPath(res)).toBe(`/${role.toLowerCase()}`);
    }
  });

  it("allows each role only in its own route prefix", async () => {
    const home: Record<SessionRole, string> = {
      ADMIN: "/admin",
      TEACHER: "/teacher",
      STUDENT: "/student",
      PARENT: "/parent",
    };
    const prefixes = ["/admin", "/teacher", "/student", "/parent"] as const;

    for (const role of Object.keys(home) as SessionRole[]) {
      const token = await tokenFor(role);
      for (const prefix of prefixes) {
        const res = await middleware(request(prefix, token));
        if (home[role] === prefix) {
          expect(res.headers.get("x-middleware-next")).toBe("1");
        } else {
          expect(res.status).toBe(307);
          expect(locationPath(res)).toBe(home[role]);
        }
      }
    }
  });

  it("redirects nested paths and ignores non-guarded paths", async () => {
    const parentToken = await tokenFor("PARENT");
    const nested = await middleware(request("/admin/assessment", parentToken));
    expect(nested.status).toBe(307);
    expect(locationPath(nested)).toBe("/parent");

    const open = await middleware(request("/something-else"));
    expect(open.headers.get("x-middleware-next")).toBe("1");
  });

  it("rejects tampered cookies and redirects to /login", async () => {
    const token = await tokenFor("ADMIN");
    const res = await middleware(request("/admin", `${token}x`));
    expect(res.status).toBe(307);
    expect(locationPath(res)).toBe("/login");
  });

  it("matches only guarded routes in the config matcher", () => {
    expect(config.matcher).toEqual([
      "/login",
      "/admin/:path*",
      "/teacher/:path*",
      "/student/:path*",
      "/parent/:path*",
    ]);
  });
});
