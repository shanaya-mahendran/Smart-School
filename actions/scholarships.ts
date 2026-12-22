"use server";

import { prisma } from "@/lib/prisma";
import { revalidatePath } from "next/cache";

export async function applyScholarship(data: {
  studentId: string;
  name: string;
  amount: number;
  type: "MERIT" | "NEED_BASED" | "SPORTS";
  validUntil: string;
}) {
  try {
    const scholarship = await prisma.scholarship.create({
      data: {
        studentId: data.studentId,
        name: data.name,
        amount: data.amount,
        type: data.type,
        validUntil: new Date(data.validUntil),
        isActive: true,
      },
      include: { student: { include: { user: true } } },
    });
    revalidatePath("/admin/scholarships");
    return {
      success: true,
      message: `Scholarship "${data.name}" awarded to ${scholarship.student.user.name}.`,
      data: scholarship,
    };
  } catch (error: any) {
    return { success: false, error: error.message || "Failed to apply scholarship." };
  }
}

export async function getScholarships(studentId?: string) {
  try {
    const scholarships = await prisma.scholarship.findMany({
      where: studentId ? { studentId } : undefined,
      include: {
        student: { include: { user: true, class: true } },
      },
      orderBy: { validUntil: "desc" },
    });
    return { success: true, data: scholarships };
  } catch (error: any) {
    return { success: false, error: error.message };
  }
}

export async function revokeScholarship(id: string) {
  try {
    await prisma.scholarship.update({
      where: { id },
      data: { isActive: false },
    });
    revalidatePath("/admin/scholarships");
    return { success: true, message: "Scholarship revoked." };
  } catch (error: any) {
    return { success: false, error: error.message };
  }
}
