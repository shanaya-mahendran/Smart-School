import { afterAll, beforeEach, describe, expect, it } from "@jest/globals";
import bcrypt from "bcryptjs";
import { loginUser, logoutUser, getCurrentUserSession, getLoggedInUserProfile } from "@/actions/auth";
import { verifySession } from "@/lib/session";
import { __clearJar, __getJar } from "../mocks/next-headers";
import { FIXTURE_USERS, IDS, TEST_PASSWORD, EMAILS } from "../helpers/fixtures";
import { prisma } from "@/lib/prisma";

describe("login, logout and password hashing", () => {
  beforeEach(() => {
    __clearJar();
  });

  afterAll(async () => {
    await prisma.$disconnect();
  });

  it.each([
    ["admin", "ADMIN"],
    ["teacherA", "TEACHER"],
    ["teacherB", "TEACHER"],
    ["studentAarav", "STUDENT"],
    ["studentBhavya", "STUDENT"],
    ["parentA", "PARENT"],
    ["parentUnlinked", "PARENT"],
   ] as any)("logs in the invented fixture user %s with role %s", async (key, expectedRole) => {
    const user = FIXTURE_USERS[key];
    const res = await loginUser(user.email, TEST_PASSWORD);
    expect(res.success).toBe(true);
    expect(res.user).toMatchObject({ id: user.id, name: user.name, email: user.email, role: expectedRole });

    const jar = __getJar();
    expect(jar.token).toBeTruthy();
    const lastSet = jar.setCalls[jar.setCalls.length - 1];
    expect(lastSet.name).toBe("user_session");
    expect(lastSet.value).toBe(jar.token);
    expect(lastSet.options).toMatchObject({
      path: "/",
      maxAge: 86400,
      httpOnly: true,
      sameSite: "lax",
      secure: process.env.NODE_ENV === "production",
    });

    const payload = await verifySession(jar.token);
    expect(payload).toMatchObject({ id: user.id, name: user.name, email: user.email, role: expectedRole });
  });

  it("normalises email case and whitespace before login", async () => {
    const res = await loginUser(`  ${EMAILS.teacherA.toUpperCase()}  `, TEST_PASSWORD);
    expect(res.success).toBe(true);
    expect(res.user?.email).toBe(EMAILS.teacherA);
  });

  it("rejects a wrong password without setting a session cookie", async () => {
    const res = await loginUser(EMAILS.admin, "WrongPassword!999");
    expect(res.success).toBe(false);
    expect(res.error).toMatch(/Invalid email or password/);
    expect(__getJar().token).toBeUndefined();
  });

  it("rejects an unknown email", async () => {
    const res = await loginUser("nobody@testschool.example", TEST_PASSWORD);
    expect(res.success).toBe(false);
    expect(res.error).toMatch(/Invalid email or password/);
    expect(__getJar().token).toBeUndefined();
  });

  it("rejects a user account with no password set", async () => {
    const email = `no-password-${Date.now()}@testschool.example`;
    await prisma.user.create({ data: { name: "No Password Test", email, role: "ADMIN" } });
    try {
      const res = await loginUser(email, TEST_PASSWORD);
      expect(res.success).toBe(false);
      expect(res.error).toMatch(/Invalid email or password/);
    } finally {
      await prisma.user.deleteMany({ where: { email } });
    }
  });

  it("stores passwords as bcrypt hashes, never as plain text", async () => {
    for (const key of ["admin", "teacherA", "studentAarav", "parentA"] as const) {
      const row = await prisma.user.findUnique({ where: { id: FIXTURE_USERS[key].id } });
      expect(row?.password).toBeTruthy();
      expect(row?.password).not.toBe(TEST_PASSWORD);
      expect(row?.password?.startsWith("$2")).toBe(true);
      expect(await bcrypt.compare(TEST_PASSWORD, row!.password!)).toBe(true);
      expect(await bcrypt.compare("WrongPassword!999", row!.password!)).toBe(false);
    }
  });

  it("logout clears the session cookie and current session", async () => {
    await loginUser(EMAILS.admin, TEST_PASSWORD);
    expect(await getCurrentUserSession()).toMatchObject({ id: IDS.userAdmin, role: "ADMIN" });

    const res = await logoutUser();
    expect(res.success).toBe(true);
    const jar = __getJar();
    const lastSet = jar.setCalls[jar.setCalls.length - 1];
    expect(lastSet).toMatchObject({ name: "user_session", value: "" });
    expect(lastSet.options).toMatchObject({ path: "/", maxAge: 0, httpOnly: true, sameSite: "lax" });
    expect(await getCurrentUserSession()).toBeNull();
  });

  it("returns the logged in profile with role-specific relations", async () => {
    expect(await getLoggedInUserProfile()).toBeNull();

    await loginUser(EMAILS.parentA, TEST_PASSWORD);
    const parentProfile = await getLoggedInUserProfile();
    expect(parentProfile?.role).toBe("PARENT");
    expect(parentProfile?.parentChildren).toHaveLength(1);
    expect(parentProfile?.parentChildren[0].student.id).toBe(IDS.studentAarav);

    await loginUser(EMAILS.studentAarav, TEST_PASSWORD);
    const studentProfile = await getLoggedInUserProfile();
    expect(studentProfile?.role).toBe("STUDENT");
    expect(studentProfile?.studentProfile?.classId).toBe(IDS.class6A);

    await loginUser(EMAILS.teacherA, TEST_PASSWORD);
    const teacherProfile = await getLoggedInUserProfile();
    expect(teacherProfile?.role).toBe("TEACHER");
    expect(teacherProfile?.staffProfile?.id).toBe(IDS.staffTeacherA);
    expect(teacherProfile?.staffProfile?.classManaged?.id).toBe(IDS.class6A);
  });

  it("rejects missing or tampered session cookies for profile lookup", async () => {
    await loginUser(EMAILS.admin, TEST_PASSWORD);
    __getJar().token = `${__getJar().token}x`;
    expect(await getCurrentUserSession()).toBeNull();
    expect(await getLoggedInUserProfile()).toBeNull();
  });
});
