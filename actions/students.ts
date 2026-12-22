"use server";

import { prisma } from "@/lib/prisma";
import { enrollStudentSchema, promoteStudentsSchema } from "@/lib/validations";
import bcrypt from "bcryptjs";
import { revalidatePath } from "next/cache";

/**
 * Deliverable 5b: Grade Promotion Server Action
 * Promotes all active students from a source class to a target class in bulk.
 */
export async function promoteStudents(fromClassId: string, toClassId: string) {
  try {
    // 1. Validate inputs
    const validated = promoteStudentsSchema.parse({ fromClassId, toClassId });

    if (validated.fromClassId === validated.toClassId) {
      return { success: false, error: "Source and target classes must be different." };
    }

    // 2. Ensure both classes exist
    const [fromClass, toClass] = await Promise.all([
      prisma.class.findUnique({ where: { id: validated.fromClassId } }),
      prisma.class.findUnique({ where: { id: validated.toClassId } }),
    ]);

    if (!fromClass || !toClass) {
      return { success: false, error: "One or both specified classes do not exist." };
    }

    // 3. Perform bulk promotion inside a transaction
    const result = await prisma.$transaction(async (tx: any) => {
      // Find count of active students to be promoted
      const studentCount = await tx.student.count({
        where: { classId: validated.fromClassId, isActive: true },
      });

      if (studentCount === 0) {
        throw new Error(`No active students found in ${fromClass.name}.`);
      }

      // Update all students to new classId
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
    console.error("Grade Promotion Error:", error);
    return {
      success: false,
      error: error.message || "Failed to promote students.",
    };
  }
}

/**
 * Enroll Student Server Action
 * Creates User and linked Student record atomically inside a Prisma transaction.
 */
export async function enrollStudent(formData: any) {
  try {
    const validated = enrollStudentSchema.parse(formData);

    // Hash password or default to Admin123!
    const hashedPassword = await bcrypt.hash(validated.password || "Admin123!", 10);

    const result = await prisma.$transaction(async (tx: any) => {
      // Check if email already registered
      const existingUser = await tx.user.findUnique({
        where: { email: validated.email },
      });

      if (existingUser) {
        throw new Error("A user with this email address already exists.");
      }

      // Create Base User
      const user = await tx.user.create({
        data: {
          name: validated.name,
          email: validated.email,
          password: hashedPassword,
          role: "STUDENT",
        },
      });

      // Create Student Profile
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
    console.error("Enrollment Error:", error);
    return {
      success: false,
      error: error.message || "Failed to enroll student.",
    };
  }
}

/**
 * Get all students with filtering & pagination
 */
export async function getStudents(query?: string, classId?: string) {
  try {
    const students = await prisma.student.findMany({
      where: {
        isActive: true,
        ...(classId && classId !== "all" ? { classId } : {}),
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
      },
      include: {
        user: true,
        class: true,
      },
      orderBy: { user: { name: "asc" } },
    });

    return { success: true, data: students };
  } catch (error: any) {
    return { success: false, error: error.message };
  }
}

export async function getStudentById(id: string) {
  try {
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
    return { success: true, data: student };
  } catch (error: any) {
    return { success: false, error: error.message };
  }
}
