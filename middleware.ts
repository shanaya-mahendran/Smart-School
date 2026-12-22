import { NextRequest, NextResponse } from "next/server";
import { ROLE_HOME, SESSION_COOKIE, verifySession, type SessionRole } from "@/lib/session";

const ROUTE_GUARDS: Array<{ prefix: string; role: SessionRole }> = [
  { prefix: "/admin", role: "ADMIN" },
  { prefix: "/teacher", role: "TEACHER" },
  { prefix: "/student", role: "STUDENT" },
  { prefix: "/parent", role: "PARENT" },
];

export async function middleware(req: NextRequest) {
  const { pathname } = req.nextUrl;
  const session = await verifySession(req.cookies.get(SESSION_COOKIE)?.value);

  if (pathname === "/login") {
    if (session) {
      return NextResponse.redirect(new URL(ROLE_HOME[session.role] || "/login", req.url));
    }
    return NextResponse.next();
  }

  const guard = ROUTE_GUARDS.find(
    (g) => pathname === g.prefix || pathname.startsWith(g.prefix + "/")
  );
  if (!guard) return NextResponse.next();

  if (!session) {
    return NextResponse.redirect(new URL("/login", req.url));
  }

  if (session.role !== guard.role) {
    return NextResponse.redirect(new URL(ROLE_HOME[session.role] || "/login", req.url));
  }

  const response = NextResponse.next();
  response.headers.set("Cache-Control", "no-store, no-cache, must-revalidate, private");
  return response;
}

export const config = {
  matcher: ["/login", "/admin/:path*", "/teacher/:path*", "/student/:path*", "/parent/:path*"],
};
