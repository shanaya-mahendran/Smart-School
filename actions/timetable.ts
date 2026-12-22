"use server";

import { prisma } from "@/lib/prisma";
import { revalidatePath } from "next/cache";

export async function getTimetableForClass(classId: string) {
  try {
    const slots = await prisma.timetable.findMany({
      where: { classId },
      include: {
        teacher: { include: { user: true } },
      },
      orderBy: [{ dayOfWeek: "asc" }, { startTime: "asc" }],
    });

    return { success: true, data: slots };
  } catch (error: any) {
    return { success: false, error: error.message };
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
    return { success: false, error: error.message || "Failed to update timetable slot." };
  }
}

export async function deleteTimetableSlot(id: string) {
  try {
    await prisma.timetable.delete({ where: { id } });
    revalidatePath("/admin/timetable");
    revalidatePath("/teacher/timetable");
    return { success: true, message: "Slot removed." };
  } catch (error: any) {
    return { success: false, error: error.message };
  }
}

export async function getTeacherTimetable(teacherId: string) {
  try {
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
    return { success: false, error: error.message };
  }
}

export async function getAllClasses() {
  try {
    const classes = await prisma.class.findMany({
      include: {
        classTeacher: { include: { user: true } },
        _count: { select: { students: true } },
      },
      orderBy: { name: "asc" },
    });
    return { success: true, data: classes };
  } catch (error: any) {
    return { success: false, error: error.message };
  }
}
