"use server";

import { prisma } from "@/lib/prisma";
import { bulkGradeEntrySchema } from "@/lib/validations";
import { calculateGradeAndGPA } from "@/lib/utils";
import { revalidatePath } from "next/cache";
import {
  NO_PERMISSION,
  canAccessExam,
  canAccessStudent,
  fail,
  requireActor,
  requireStaff,
} from "@/lib/authz";

export async function bulkSaveGrades(examId: string, grades: Array<{ studentId: string; marksObtained: number; remarks?: string }>) {
  try {
    const actor = await requireStaff();
    const validated = bulkGradeEntrySchema.parse({ examId, grades });

    const exam = await prisma.exam.findUnique({
      where: { id: validated.examId },
    });

    if (!exam) {
      return { success: false, error: "Exam not found." };
    }

    const allowed = await canAccessExam(actor, {
      classId: exam.classId,
      subject: exam.subject,
      createdById: exam.createdById,
    });
    if (!allowed) throw new Error(NO_PERMISSION);

    const upsertPromises = validated.grades.map((g) => {
      const { grade } = calculateGradeAndGPA(g.marksObtained, exam.maxMarks);

      return prisma.grade.upsert({
        where: {
          studentId_examId: {
            studentId: g.studentId,
            examId: validated.examId,
          },
        },
        update: {
          marksObtained: g.marksObtained,
          grade,
          remarks: g.remarks,
        },
        create: {
          studentId: g.studentId,
          examId: validated.examId,
          marksObtained: g.marksObtained,
          grade,
          remarks: g.remarks,
        },
      });
    });

    await prisma.$transaction(upsertPromises);

    revalidatePath("/admin/grades");
    revalidatePath("/teacher/grades");

    return {
      success: true,
      message: `Successfully saved marks for ${validated.grades.length} student(s).`,
    };
  } catch (error: any) {
    return fail(error);
  }
}

export async function getReportCardData(studentId: string) {
  try {
    const actor = await requireActor();
    const student = await prisma.student.findUnique({
      where: { id: studentId },
      include: {
        user: true,
        class: {
          include: {
            classTeacher: { include: { user: true } },
          },
        },
        grades: {
          include: { exam: true },
        },
        attendances: true,
      },
    });

    if (!student) {
      return { success: false, error: "Student not found." };
    }

    const allowed = await canAccessStudent(actor, studentId);
    if (!allowed) throw new Error(NO_PERMISSION);

    let totalGPA = 0;
    let count = 0;

    const gradesWithGPA = student.grades.map((g: any) => {
      const { gpa } = calculateGradeAndGPA(g.marksObtained, g.exam.maxMarks);
      totalGPA += gpa;
      count += 1;
      return {
        ...g,
        gpa,
      };
    });

    const cumulativeGPA = count > 0 ? (totalGPA / count).toFixed(2) : "0.00";

    const totalDays = student.attendances.length;
    const presentDays = student.attendances.filter((a: any) => a.status === "PRESENT").length;
    const attendancePercentage = totalDays > 0 ? ((presentDays / totalDays) * 100).toFixed(1) : "100.0";

    return {
      success: true,
      data: {
        student,
        grades: gradesWithGPA,
        cumulativeGPA,
        attendancePercentage,
        totalDays,
        presentDays,
      },
    };
  } catch (error: any) {
    return fail(error);
  }
}
