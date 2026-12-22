"use server";

import { prisma } from "@/lib/prisma";
import { cookies } from "next/headers";
import { SESSION_COOKIE, verifySession, type SessionPayload } from "@/lib/session";
import { writeAuditLog } from "@/lib/audit";

async function getActor(): Promise<SessionPayload> {
  const token = cookies().get(SESSION_COOKIE)?.value;
  const session = await verifySession(token);
  if (!session) throw new Error("Please sign in again.");
  return session;
}

function fail(error: any) {
  return { success: false as const, error: error?.message || "Something went wrong." };
}

export async function createNotice(data: {
  title: string;
  body: string;
  audienceRole?: "ADMIN" | "TEACHER" | "STUDENT" | "PARENT" | null;
  classId?: string | null;
}) {
  try {
    const actor = await getActor();
    if (actor.role !== "ADMIN") {
      return { success: false, error: "Only an administrator can publish notices." };
    }
    const title = (data?.title || "").trim();
    const body = (data?.body || "").trim();
    if (title.length < 2) return { success: false, error: "Notice title is too short." };
    if (body.length < 2) return { success: false, error: "Notice text is too short." };
    const allowedRoles = ["ADMIN", "TEACHER", "STUDENT", "PARENT"];
    const audienceRole =
      data?.audienceRole && allowedRoles.includes(data.audienceRole) ? (data.audienceRole as any) : null;
    let classId: string | null = null;
    if (data?.classId) {
      const cls = await prisma.class.findUnique({ where: { id: data.classId }, select: { id: true } });
      if (!cls) return { success: false, error: "Selected class does not exist." };
      classId = cls.id;
    }
    const notice = await prisma.notice.create({
      data: {
        title: title.slice(0, 200),
        body: body.slice(0, 4000),
        audienceRole,
        classId,
        createdById: actor.id,
        createdByName: actor.name,
      },
    });
    await writeAuditLog({
      actorId: actor.id,
      actorName: actor.name,
      action: "CREATE_NOTICE",
      entity: "Notice",
      entityId: notice.id,
      meta: { audienceRole, classId },
    });
    return { success: true, data: notice };
  } catch (error) {
    return fail(error);
  }
}

export async function deleteNotice(noticeId: string) {
  try {
    const actor = await getActor();
    if (actor.role !== "ADMIN") return { success: false, error: "Only an administrator can delete notices." };
    const notice = await prisma.notice.findUnique({ where: { id: noticeId } });
    if (!notice) return { success: false, error: "Notice not found." };
    await prisma.notice.delete({ where: { id: noticeId } });
    await writeAuditLog({
      actorId: actor.id,
      actorName: actor.name,
      action: "DELETE_NOTICE",
      entity: "Notice",
      entityId: noticeId,
      meta: { title: notice.title },
    });
    return { success: true };
  } catch (error) {
    return fail(error);
  }
}

export async function getAdminNotices() {
  try {
    const actor = await getActor();
    if (actor.role !== "ADMIN") return { success: false, error: "Administrator access only." };
    const notices = await prisma.notice.findMany({
      include: { class: true },
      orderBy: { publishedAt: "desc" },
      take: 100,
    });
    return { success: true, data: notices };
  } catch (error) {
    return fail(error);
  }
}

/** Notices visible to the signed-in user, filtered by role and class. */
export async function getMyNotices() {
  try {
    const actor = await getActor();
    const role = actor.role;

    let classIds: string[] = [];
    if (role === "STUDENT") {
      const student = await prisma.student.findUnique({ where: { userId: actor.id }, select: { classId: true } });
      if (student?.classId) classIds = [student.classId];
    } else if (role === "PARENT") {
      const links = await prisma.parentChild.findMany({
        where: { parentId: actor.id },
        include: { student: { select: { classId: true } } },
      });
      classIds = links.map((l) => l.student.classId).filter((c): c is string => !!c);
    } else if (role === "TEACHER") {
      const staff = await prisma.staff.findUnique({
        where: { userId: actor.id },
        include: { classManaged: { select: { id: true } } },
      });
      if (staff?.classManaged) classIds = [staff.classManaged.id];
    }

    const notices = await prisma.notice.findMany({
      where: {
        AND: [
          { OR: [{ audienceRole: null }, { audienceRole: role }] },
          { OR: [{ classId: null }, ...(classIds.length ? [{ classId: { in: classIds } }] : [])] },
        ],
      },
      include: { class: true },
      orderBy: { publishedAt: "desc" },
      take: 100,
    });
    return { success: true, data: notices };
  } catch (error) {
    return fail(error);
  }
}
