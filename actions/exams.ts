"use server";

import { prisma } from "@/lib/prisma";
import { revalidatePath } from "next/cache";
import {
  NO_PERMISSION,
  canAccessExam,
  fail,
  getAccessibleClassIds,
  getTeacherStaff,
  requireActor,
  requireStaff,
} from "@/lib/authz";

export async function createExam(data: {
  title: string;
  classId: string;
  subject: string;
  examDate: string;
  maxMarks: number;
  passingMarks: number;
  type: "QUIZ" | "MID_TERM" | "FINAL";
  createdById: string;
}) {
  try {
    const actor = await requireStaff();
    let createdById = data.createdById;
    if (actor.role === "TEACHER") {
      const staff = await getTeacherStaff(actor);
      if (!staff) throw new Error(NO_PERMISSION);
      const allowed = await canAccessExam(actor, {
        classId: data.classId,
        subject: data.subject,
        createdById: staff.id,
      });
      if (!allowed) throw new Error(NO_PERMISSION);
      createdById = staff.id;
    }

    const exam = await prisma.exam.create({
      data: {
        title: data.title,
        classId: data.classId,
        subject: data.subject,
        examDate: new Date(data.examDate),
        maxMarks: data.maxMarks,
        passingMarks: data.passingMarks,
        type: data.type,
        createdById,
      },
      include: { class: true, createdBy: { include: { user: true } } },
    });

    revalidatePath("/admin/exams");
    revalidatePath("/admin/grades");
    return { success: true, message: `Exam "${exam.title}" created.`, data: exam };
  } catch (error: any) {
    return fail(error);
  }
}

export async function getExams(classId?: string) {
  try {
    const actor = await requireActor();
    const accessible = await getAccessibleClassIds(actor);
    if (classId && accessible !== null && !accessible.includes(classId)) {
      throw new Error(NO_PERMISSION);
    }
    const where: any = {};
    if (classId) where.classId = classId;
    else if (accessible !== null) where.classId = { in: accessible };

    const exams = await prisma.exam.findMany({
      where,
      include: {
        class: true,
        createdBy: { include: { user: true } },
        _count: { select: { grades: true } },
      },
      orderBy: { examDate: "desc" },
    });

    if (actor.role === "TEACHER") {
      const allowed = await Promise.all(
        exams.map((exam) =>
          canAccessExam(actor, { classId: exam.classId, subject: exam.subject, createdById: exam.createdById })
        )
      );
      return { success: true, data: exams.filter((_, i) => allowed[i]) };
    }
    return { success: true, data: exams };
  } catch (error: any) {
    return fail(error);
  }
}

export async function getExamWithGrades(examId: string) {
  try {
    const actor = await requireStaff();
    const exam = await prisma.exam.findUnique({
      where: { id: examId },
      include: {
        class: {
          include: {
            students: {
              where: { isActive: true },
              include: {
                user: true,
                grades: { where: { examId } },
              },
              orderBy: { user: { name: "asc" } },
            },
          },
        },
      },
    });
    if (!exam) return { success: false, error: "Exam not found." };
    const allowed = await canAccessExam(actor, {
      classId: exam.classId,
      subject: exam.subject,
      createdById: exam.createdById,
    });
    if (!allowed) throw new Error(NO_PERMISSION);
    return { success: true, data: exam };
  } catch (error: any) {
    return fail(error);
  }
}
