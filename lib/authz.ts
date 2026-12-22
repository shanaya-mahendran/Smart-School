// Shared server-side authorization helpers used by server actions.
// Every action must check the session, the role, and the data ownership.

import { cookies } from "next/headers";
import { prisma } from "@/lib/prisma";
import { SESSION_COOKIE, verifySession, type SessionPayload, type SessionRole } from "@/lib/session";

export const AUTH_REQUIRED = "Please sign in again.";
export const NO_PERMISSION = "You do not have permission for this action.";

function normalizeSubject(value: string | null | undefined): string {
  return String(value || "").trim().toLowerCase();
}

export function fail(error: any): any {
  return { success: false as const, error: error?.message || "Something went wrong." };
}

export async function getOptionalActor(): Promise<SessionPayload | null> {
  const token = cookies().get(SESSION_COOKIE)?.value;
  return verifySession(token);
}

export async function requireActor(): Promise<SessionPayload> {
  const actor = await getOptionalActor();
  if (!actor) throw new Error(AUTH_REQUIRED);
  return actor;
}

export async function requireRole(roles: SessionRole[], message = NO_PERMISSION): Promise<SessionPayload> {
  const actor = await requireActor();
  if (!roles.includes(actor.role)) throw new Error(message);
  return actor;
}

export async function requireAdmin(message = "Administrator access only."): Promise<SessionPayload> {
  return requireRole(["ADMIN"], message);
}

export async function requireStaff(message = NO_PERMISSION): Promise<SessionPayload> {
  return requireRole(["ADMIN", "TEACHER"], message);
}

export async function getTeacherStaff(actor: SessionPayload) {
  if (actor.role !== "TEACHER") return null;
  return prisma.staff.findUnique({
    where: { userId: actor.id },
    include: {
      classManaged: { select: { id: true, name: true } },
      timetableSlots: { select: { classId: true, subjectName: true, class: { select: { name: true } } } },
    },
  });
}

export async function getTeacherAssignedClassIds(actor: SessionPayload): Promise<Set<string>> {
  const staff = await getTeacherStaff(actor);
  const ids = new Set<string>();
  if (!staff) return ids;
  if (staff.classManaged) ids.add(staff.classManaged.id);
  for (const slot of staff.timetableSlots) ids.add(slot.classId);
  return ids;
}

export async function canTeacherAccessClass(actor: SessionPayload, classId: string): Promise<boolean> {
  if (actor.role === "ADMIN") return true;
  if (actor.role !== "TEACHER") return false;
  const ids = await getTeacherAssignedClassIds(actor);
  return ids.has(classId);
}

export async function canTeacherAccessSubject(
  actor: SessionPayload,
  classId: string,
  subjectName: string | null | undefined
): Promise<boolean> {
  if (actor.role === "ADMIN") return true;
  if (actor.role !== "TEACHER") return false;
  const staff = await getTeacherStaff(actor);
  if (!staff) return false;
  const wanted = normalizeSubject(subjectName);
  if (!wanted) return false;
  return staff.timetableSlots.some(
    (slot) => slot.classId === classId && normalizeSubject(slot.subjectName) === wanted
  );
}

/** Returns null for ADMIN (all classes), or the list of class ids visible to the actor. */
export async function getAccessibleClassIds(actor: SessionPayload): Promise<string[] | null> {
  if (actor.role === "ADMIN") return null;
  if (actor.role === "TEACHER") return Array.from(await getTeacherAssignedClassIds(actor));
  if (actor.role === "STUDENT") {
    const student = await prisma.student.findUnique({ where: { userId: actor.id }, select: { classId: true } });
    return student?.classId ? [student.classId] : [];
  }
  if (actor.role === "PARENT") {
    const links = await prisma.parentChild.findMany({
      where: { parentId: actor.id },
      include: { student: { select: { classId: true } } },
    });
    return Array.from(new Set(links.map((l) => l.student.classId).filter((c): c is string => !!c)));
  }
  return [];
}

export async function canAccessClass(actor: SessionPayload, classId: string): Promise<boolean> {
  if (actor.role === "ADMIN") return true;
  const ids = await getAccessibleClassIds(actor);
  return !!ids && ids.includes(classId);
}

export async function canAccessStudent(actor: SessionPayload, studentId: string): Promise<boolean> {
  const student = await prisma.student.findUnique({
    where: { id: studentId },
    select: { id: true, userId: true, classId: true },
  });
  if (!student) return false;
  if (actor.role === "ADMIN") return true;
  if (actor.role === "STUDENT") return student.userId === actor.id;
  if (actor.role === "PARENT") {
    const link = await prisma.parentChild.findUnique({
      where: { parentId_studentId: { parentId: actor.id, studentId } },
      select: { id: true },
    });
    return !!link;
  }
  if (actor.role === "TEACHER") {
    if (!student.classId) return false;
    return canTeacherAccessClass(actor, student.classId);
  }
  return false;
}

/** Student finance records: parent linked child, own student account, or admin only. */
export async function canAccessStudentFinance(actor: SessionPayload, studentId: string): Promise<boolean> {
  if (actor.role === "ADMIN") return true;
  if (actor.role === "TEACHER") return false;
  return canAccessStudent(actor, studentId);
}

export interface ModuleAccessShape {
  classId: string;
  createdById: string | null;
  subjectName?: string | null;
  subject?: { name: string } | null;
}

export async function canAccessModule(actor: SessionPayload, mod: ModuleAccessShape): Promise<boolean> {
  if (actor.role === "ADMIN") return true;
  if (actor.role !== "TEACHER") return false;
  const staff = await getTeacherStaff(actor);
  if (!staff) return false;
  // A teacher who created the module remains responsible for it.
  if (mod.createdById && (mod.createdById === staff.id || mod.createdById === actor.id)) {
    return true;
  }
  if (!(await canTeacherAccessClass(actor, mod.classId))) return false;
  const subjectName = mod.subjectName ?? mod.subject?.name ?? "";
  return canTeacherAccessSubject(actor, mod.classId, subjectName);
}

export async function requireModuleAccess(actor: SessionPayload, moduleId: string) {
  const mod = await prisma.module.findUnique({
    where: { id: moduleId },
    include: { subject: true },
  });
  if (!mod) throw new Error("Module not found.");
  const allowed = await canAccessModule(actor, {
    classId: mod.classId,
    createdById: mod.createdById,
    subjectName: mod.subject?.name,
  });
  if (!allowed) throw new Error(NO_PERMISSION);
  return mod;
}

export async function canAccessExam(
  actor: SessionPayload,
  exam: { classId: string; subject: string; createdById: string }
): Promise<boolean> {
  if (actor.role === "ADMIN") return true;
  if (actor.role === "TEACHER") {
    if (!(await canTeacherAccessClass(actor, exam.classId))) return false;
    const staff = await getTeacherStaff(actor);
    if (staff && exam.createdById === staff.id) return true;
    return canTeacherAccessSubject(actor, exam.classId, exam.subject);
  }
  return canAccessClass(actor, exam.classId);
}

export async function hashPassword(password: string) {
  const bcrypt = (await import("bcryptjs")).default;
  return bcrypt.hash(password, 10);
}
