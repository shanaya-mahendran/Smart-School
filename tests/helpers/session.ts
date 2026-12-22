import { signSession, type SessionRole } from "@/lib/session";
import { __clearJar, __getJar } from "../mocks/next-headers";
import type { FixtureUser } from "./fixtures";

export async function signInAs(user: FixtureUser) {
  const { token } = await signSession({
    id: user.id,
    name: user.name,
    email: user.email,
    role: user.role,
  });
  __getJar().token = token;
  return token;
}

export async function signInAsRaw(payload: {
  id: string;
  name: string;
  email: string;
  role: SessionRole;
  staffId?: string;
  studentId?: string;
}) {
  const { token } = await signSession(payload);
  __getJar().token = token;
  return token;
}

export function signOutTest() {
  __clearJar();
}

export function getCookieJar() {
  return __getJar();
}
