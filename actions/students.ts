"use server";

import { prisma } from "@/lib/prisma";
import { enrollStudentSchema, promoteStudentsSchema } from "@/lib/validations";
import bcrypt from "bcryptjs";
import { revalidatePath } from "next/cache";
import {
  NO_PERMISSION,
  canAccessStudent,
  fail,
  getAccessibleClassIds,
  requireActor,
  requireAdmin,
  requireStaff,
} from "@/lib/authz";

export async function promoteStudents(fromClassId: string, toClassId: string) {
  try {
    await requireAdmin();
    const validated = promoteStudentsSchema.parse({ fromClassId, toClassId });

    if (validated.fromClassId === validated.toClassId) {
      return { success: false, error: "Source and target classes must be different." };
    }

    const [fromClass, toClass] = await Promise.all([
      prisma.class.findUnique({ where: { id: validated.fromClassId } }),
      prisma.class.findUnique({ where: { id: validated.toClassId } }),
    ]);

    if (!fromClass || !toClass) {
      return { success: false, error: "One or both specified classes do not exist." };
    }

    const result = await prisma.$transaction(async (tx: any) => {
      const studentCount = await tx.student.count({
        where: { classId: validated.fromClassId, isActive: true },
      });

      if (studentCount === 0) {
        throw new Error(`No active students found in ${fromClass.name}.`);
      }

      const updateResult = await tx.student.updateMany({
        where: { classId: validated.fromClassId, isActive: true },
        data: { classId: validated.toClassId },
      });

      return {
        promotedCount: updateResult.count,
        fromClassName: fromClass.name,
        toClassName: toClass.name,
      };
    });

    revalidatePath("/admin/students");
    revalidatePath("/admin/classes");

    return {
      success: true,
      message: `Successfully promoted ${result.promotedCount} student(s) from ${result.fromClassName} to ${result.toClassName}.`,
      data: result,
    };
  } catch (error: any) {
    return fail(error);
  }
}

export async function enrollStudent(formData: any) {
  try {
    await requireAdmin();
    const validated = enrollStudentSchema.parse(formData);

    const hashedPassword = await bcrypt.hash(validated.password, 10);

    const result = await prisma.$transaction(async (tx: any) => {
      const existingUser = await tx.user.findUnique({
        where: { email: validated.email },
      });

      if (existingUser) {
        throw new Error("A user with this email address already exists.");
      }

      const user = await tx.user.create({
        data: {
          name: validated.name,
          email: validated.email,
          password: hashedPassword,
          role: "STUDENT",
        },
      });

      const student = await tx.student.create({
        data: {
          userId: user.id,
          dateOfBirth: new Date(validated.dateOfBirth),
          gender: validated.gender as any,
          address: validated.address,
          emergencyContact: validated.emergencyContact,
          guardianName: validated.guardianName,
          guardianPhone: validated.guardianPhone,
          classId: validated.classId || null,
        },
        include: {
          user: true,
          class: true,
        },
      });

      return student;
    });

    revalidatePath("/admin/students");

    return {
      success: true,
      message: `Enrolled student ${result.user.name} successfully.`,
      data: result,
    };
  } catch (error: any) {
    return fail(error);
  }
}

export async function getStudents(query?: string, classId?: string) {
  try {
    const actor = await requireStaff();
    const accessible = await getAccessibleClassIds(actor);
    if (classId && accessible !== null && !accessible.includes(classId)) {
      throw new Error(NO_PERMISSION);
    }

    const where: any = {
      isActive: true,
      ...(classId && classId !== "all" ? { classId } : {}),
      ...(accessible !== null ? { classId: classId && classId !== "all" ? classId : { in: accessible } } : {}),
      ...(query
        ? {
            user: {
              OR: [
                { name: { contains: query, mode: "insensitive" } },
                { email: { contains: query, mode: "insensitive" } },
              ],
            },
          }
        : {}),
    };

    const students = await prisma.student.findMany({
      where,
      include: {
        user: true,
        class: true,
      },
      orderBy: { user: { name: "asc" } },
    });

    return { success: true, data: students };
  } catch (error: any) {
    return fail(error);
  }
}

export async function getStudentById(id: string) {
  try {
    const actor = await requireActor();
    const student = await prisma.student.findUnique({
      where: { id },
      include: {
        user: true,
        class: { include: { classTeacher: { include: { user: true } } } },
        grades: { include: { exam: true }, orderBy: { exam: { examDate: "desc" } } },
        attendances: { orderBy: { date: "desc" } },
        invoices: { include: { payments: true }, orderBy: { issueDate: "desc" } },
        scholarships: { orderBy: { validUntil: "desc" } },
      },
    });
    if (!student) return { success: false, error: "Student not found." };
    const allowed = await canAccessStudent(actor, id);
    if (!allowed) throw new Error(NO_PERMISSION);
    return { success: true, data: student };
  } catch (error: any) {
    return fail(error);
  }
}
