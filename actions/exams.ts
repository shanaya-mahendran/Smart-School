"use server";

import { prisma } from "@/lib/prisma";
import { revalidatePath } from "next/cache";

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
    const exam = await prisma.exam.create({
      data: {
        title: data.title,
        classId: data.classId,
        subject: data.subject,
        examDate: new Date(data.examDate),
        maxMarks: data.maxMarks,
        passingMarks: data.passingMarks,
        type: data.type,
        createdById: data.createdById,
      },
      include: { class: true, createdBy: { include: { user: true } } },
    });

    revalidatePath("/admin/exams");
    revalidatePath("/admin/grades");
    return { success: true, message: `Exam "${exam.title}" created.`, data: exam };
  } catch (error: any) {
    return { success: false, error: error.message || "Failed to create exam." };
  }
}

export async function getExams(classId?: string) {
  try {
    const exams = await prisma.exam.findMany({
      where: classId ? { classId } : undefined,
      include: {
        class: true,
        createdBy: { include: { user: true } },
        _count: { select: { grades: true } },
      },
      orderBy: { examDate: "desc" },
    });
    return { success: true, data: exams };
  } catch (error: any) {
    return { success: false, error: error.message };
  }
}

export async function getExamWithGrades(examId: string) {
  try {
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
    return { success: true, data: exam };
  } catch (error: any) {
    return { success: false, error: error.message };
  }
}
