"use server";

import { prisma } from "@/lib/prisma";
import { revalidatePath } from "next/cache";
import { fail, getAccessibleClassIds, requireActor, requireAdmin } from "@/lib/authz";

export async function createClass(data: {
  name: string;
  academicYear: string;
  roomNumber?: string;
  capacity?: number;
  classTeacherId?: string;
}) {
  try {
    await requireAdmin();
    const existing = await prisma.class.findFirst({
      where: { name: data.name, academicYear: data.academicYear },
    });

    if (existing) {
      return { success: false, error: `Class ${data.name} already exists for ${data.academicYear}.` };
    }

    const newClass = await prisma.class.create({
      data: {
        name: data.name,
        academicYear: data.academicYear,
        roomNumber: data.roomNumber,
        capacity: data.capacity || 40,
        classTeacherId: data.classTeacherId || null,
      },
    });

    revalidatePath("/admin/classes");
    revalidatePath("/admin/students");
    revalidatePath("/admin/timetable");
    revalidatePath("/admin/exams");
    revalidatePath("/admin/attendance");
    revalidatePath("/admin/fee-structure");

    return { success: true, message: `Class ${newClass.name} created successfully.`, data: newClass };
  } catch (error: any) {
    return fail(error);
  }
}

export async function getClasses() {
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

export async function deleteClass(id: string) {
  try {
    await requireAdmin();
    await prisma.class.delete({ where: { id } });
    revalidatePath("/admin/classes");
    return { success: true, message: "Class deleted successfully." };
  } catch (error: any) {
    return fail(error);
  }
}
