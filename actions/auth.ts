"use server";

import { prisma } from "@/lib/prisma";
import bcrypt from "bcryptjs";
import { cookies } from "next/headers";
import { SESSION_COOKIE, signSession, verifySession, type SessionRole } from "@/lib/session";

const MAX_FAILED_ATTEMPTS = 5;
const LOCKOUT_MS = 15 * 60 * 1000;
const failedAttempts = new Map<string, { count: number; lockUntil: number }>();

export async function loginUser(email: string, password: string) {
  try {
    const normalizedEmail = email.trim().toLowerCase();
    const now = Date.now();
    const state = failedAttempts.get(normalizedEmail);
    if (state && state.lockUntil > now) {
      return { success: false, error: "Too many failed login attempts. Try again later." };
    }

    const user = await prisma.user.findUnique({
      where: { email: normalizedEmail },
      include: {
        staffProfile: true,
        studentProfile: true,
      },
    });

    if (!user) {
      recordFailedAttempt(normalizedEmail, now);
      return { success: false, error: "Invalid email or password." };
    }

    if (!user.password) {
      recordFailedAttempt(normalizedEmail, now);
      return { success: false, error: "Invalid email or password." };
    }

    const isValid = await bcrypt.compare(password, user.password);
    if (!isValid) {
      recordFailedAttempt(normalizedEmail, now);
      return { success: false, error: "Invalid email or password." };
    }

    failedAttempts.delete(normalizedEmail);

    const sessionUser = {
      id: user.id,
      name: user.name,
      email: user.email,
      role: user.role as SessionRole,
      staffId: user.staffProfile?.id,
      studentId: user.studentProfile?.id,
    };

    const { token, maxAge } = await signSession(sessionUser);

    // Signed, HttpOnly session cookie. Browser scripts cannot read it.
    cookies().set(SESSION_COOKIE, token, {
      path: "/",
      maxAge,
      httpOnly: true,
      sameSite: "lax",
      secure: process.env.NODE_ENV === "production",
    });

    return { success: true, user: sessionUser };
  } catch (error) {
    return { success: false, error: "Failed to log in." };
  }
}

function recordFailedAttempt(email: string, now: number) {
  const current = failedAttempts.get(email) || { count: 0, lockUntil: 0 };
  const count = current.count + 1;
  const lockUntil = count >= MAX_FAILED_ATTEMPTS ? now + LOCKOUT_MS : 0;
  failedAttempts.set(email, { count, lockUntil });
}

export async function logoutUser() {
  try {
    cookies().set(SESSION_COOKIE, "", {
      path: "/",
      maxAge: 0,
      httpOnly: true,
      sameSite: "lax",
      secure: process.env.NODE_ENV === "production",
    });
    return { success: true };
  } catch (error) {
    return { success: false, error: "Failed to log out." };
  }
}

export async function getCurrentUserSession() {
  try {
    const token = cookies().get(SESSION_COOKIE)?.value;
    return await verifySession(token);
  } catch (error) {
    return null;
  }
}

export async function getLoggedInUserProfile() {
  try {
    const session = await getCurrentUserSession();
    if (!session || !session.email) return null;

    const user = await prisma.user.findUnique({
      where: { email: session.email },
      include: {
        staffProfile: {
          include: {
            classManaged: true,
            timetableSlots: {
              include: { class: true },
              orderBy: [{ dayOfWeek: "asc" }, { startTime: "asc" }],
            },
          },
        },
        studentProfile: {
          include: {
            class: true,
            grades: { include: { exam: true } },
            attendances: true,
            invoices: { include: { payments: true } },
            scholarships: true,
          },
        },
        parentChildren: {
          include: {
            student: {
              include: {
                user: true,
                class: true,
                grades: { include: { exam: true } },
                attendances: true,
                invoices: true,
              },
            },
          },
        },
      },
    });

    return user;
  } catch (error) {
    return null;
  }
}
