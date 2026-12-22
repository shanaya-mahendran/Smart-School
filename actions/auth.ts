"use server";

import { prisma } from "@/lib/prisma";
import bcrypt from "bcryptjs";
import { cookies } from "next/headers";
import { SESSION_COOKIE, signSession, verifySession, type SessionRole } from "@/lib/session";

export async function loginUser(email: string, password: string) {
  try {
    const normalizedEmail = email.trim().toLowerCase();
    const user = await prisma.user.findUnique({
      where: { email: normalizedEmail },
      include: {
        staffProfile: true,
        studentProfile: true,
      },
    });

    if (!user) {
      return { success: false, error: "No user found with this email address." };
    }

    if (!user.password) {
      return { success: false, error: "This account has no password set. Contact the administrator." };
    }

    const isValid = await bcrypt.compare(password, user.password);
    if (!isValid) {
      return { success: false, error: "Incorrect password. Please try again." };
    }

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
  } catch (error: any) {
    return { success: false, error: error.message || "Failed to log in." };
  }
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
  } catch (error: any) {
    return { success: false, error: error.message };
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
