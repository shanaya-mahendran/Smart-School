"use server";

import { prisma } from "@/lib/prisma";
import { revalidatePath } from "next/cache";
import {
  NO_PERMISSION,
  canAccessClass,
  fail,
  getAccessibleClassIds,
  getTeacherStaff,
  requireActor,
  requireAdmin,
  requireRole,
} from "@/lib/authz";

export async function getTimetableForClass(classId: string) {
  try {
    const actor = await requireActor();
    const allowed = await canAccessClass(actor, classId);
    if (!allowed) throw new Error(NO_PERMISSION);
    const slots = await prisma.timetable.findMany({
      where: { classId },
      include: {
        teacher: { include: { user: true } },
      },
      orderBy: [{ dayOfWeek: "asc" }, { startTime: "asc" }],
    });

    return { success: true, data: slots };
  } catch (error: any) {
    return fail(error);
  }
}

export async function createTimetableSlot(data: {
  classId: string;
  dayOfWeek: "MONDAY" | "TUESDAY" | "WEDNESDAY" | "THURSDAY" | "FRIDAY" | "SATURDAY" | "SUNDAY";
  startTime: string;
  endTime: string;
  subjectName: string;
  teacherId: string;
}) {
  try {
    await requireAdmin();
    const slot = await prisma.timetable.upsert({
      where: {
        classId_dayOfWeek_startTime: {
          classId: data.classId,
          dayOfWeek: data.dayOfWeek,
          startTime: data.startTime,
        },
      },
      update: {
        endTime: data.endTime,
        subjectName: data.subjectName,
        teacherId: data.teacherId,
      },
      create: {
        classId: data.classId,
        dayOfWeek: data.dayOfWeek,
        startTime: data.startTime,
        endTime: data.endTime,
        subjectName: data.subjectName,
        teacherId: data.teacherId,
      },
    });

    revalidatePath("/admin/timetable");
    revalidatePath("/teacher/timetable");

    return { success: true, message: "Timetable slot updated successfully.", data: slot };
  } catch (error: any) {
    return fail(error);
  }
}

export async function deleteTimetableSlot(id: string) {
  try {
    await requireAdmin();
    await prisma.timetable.delete({ where: { id } });
    revalidatePath("/admin/timetable");
    revalidatePath("/teacher/timetable");
    return { success: true, message: "Slot removed." };
  } catch (error: any) {
    return fail(error);
  }
}

export async function getTeacherTimetable(teacherId: string) {
  try {
    const actor = await requireActor();
    if (actor.role === "TEACHER") {
      const staff = await getTeacherStaff(actor);
      if (!staff || staff.id !== teacherId) throw new Error(NO_PERMISSION);
    } else if (actor.role !== "ADMIN") {
      throw new Error(NO_PERMISSION);
    }
    const slots = await prisma.timetable.findMany({
      where: { teacherId },
      include: {
        class: true,
        teacher: { include: { user: true } },
      },
      orderBy: [{ dayOfWeek: "asc" }, { startTime: "asc" }],
    });
    return { success: true, data: slots };
  } catch (error: any) {
    return fail(error);
  }
}

export async function getAllClasses() {
  try {
    const actor = await requireActor();
    const accessible = await getAccessibleClassIds(actor);
    const classes = await prisma.class.findMany({
      where: accessible === null ? undefined : { id: { in: accessible } },
      include: {
        classTeacher: { include: { user: true } },
        _count: { select: { students: true } },
      },
      orderBy: { name: "asc" },
    });
    return { success: true, data: classes };
  } catch (error: any) {
    return fail(error);
  }
}
