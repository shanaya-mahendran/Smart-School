"use server";

import { prisma } from "@/lib/prisma";
import { revalidatePath } from "next/cache";

export async function createFeeStructure(data: {
  classId: string;
  feeType: "TUITION" | "TRANSPORT" | "LAB" | "LIBRARY" | "SPORTS";
  amount: number;
  dueDate?: number;
}) {
  try {
    const fee = await prisma.feeStructure.create({
      data: {
        classId: data.classId,
        feeType: data.feeType,
        amount: data.amount,
        dueDate: data.dueDate,
      },
    });
    revalidatePath("/admin/fee-structure");
    return { success: true, message: "Fee component added.", data: fee };
  } catch (error: any) {
    return { success: false, error: error.message || "Failed to create fee structure." };
  }
}

export async function getFeeStructures(classId?: string) {
  try {
    const fees = await prisma.feeStructure.findMany({
      where: classId ? { classId } : undefined,
      include: { class: true },
      orderBy: { feeType: "asc" },
    });
    return { success: true, data: fees };
  } catch (error: any) {
    return { success: false, error: error.message };
  }
}

export async function deleteFeeStructure(id: string) {
  try {
    await prisma.feeStructure.delete({ where: { id } });
    revalidatePath("/admin/fee-structure");
    return { success: true };
  } catch (error: any) {
    return { success: false, error: error.message };
  }
}

export async function getInvoices(status?: string, classId?: string) {
  try {
    const invoices = await prisma.invoice.findMany({
      where: {
        ...(status && status !== "ALL" ? { status: status as any } : {}),
        ...(classId ? { student: { classId } } : {}),
      },
      include: {
        student: {
          include: {
            user: true,
            class: true,
          },
        },
        payments: true,
        feeStructure: true,
      },
      orderBy: { issueDate: "desc" },
    });
    return { success: true, data: invoices };
  } catch (error: any) {
    return { success: false, error: error.message };
  }
}

export async function getStudentInvoices(studentId: string) {
  try {
    const invoices = await prisma.invoice.findMany({
      where: { studentId },
      include: { payments: true, feeStructure: true },
      orderBy: { issueDate: "desc" },
    });
    return { success: true, data: invoices };
  } catch (error: any) {
    return { success: false, error: error.message };
  }
}
