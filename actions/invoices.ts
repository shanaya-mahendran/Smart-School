"use server";

import { prisma } from "@/lib/prisma";
import { generateInvoiceNumber } from "@/lib/utils";
import { recordPaymentSchema } from "@/lib/validations";
import { revalidatePath } from "next/cache";

export async function getInvoices(statusFilter?: string, classFilter?: string) {
  try {
    const invoices = await prisma.invoice.findMany({
      where: {
        ...(statusFilter && statusFilter !== "all" ? { status: statusFilter as any } : {}),
        ...(classFilter && classFilter !== "all"
          ? { student: { classId: classFilter } }
          : {}),
      },
      include: {
        student: {
          include: {
            user: true,
            class: true,
          },
        },
        payments: true,
      },
      orderBy: { issueDate: "desc" },
    });
    return { success: true, data: invoices };
  } catch (error: any) {
    return { success: false, error: error.message };
  }
}

export async function generateClassInvoices(classId: string, dueDateStr: string) {
  try {
    const feeStructures = await prisma.feeStructure.findMany({
      where: { classId },
    });

    if (feeStructures.length === 0) {
      return { success: false, error: "No fee structure defined for this class." };
    }

    const totalFeeAmount = feeStructures.reduce((acc: number, f: any) => acc + f.amount, 0);
    const students = await prisma.student.findMany({
      where: { classId, isActive: true },
      include: { scholarships: { where: { isActive: true } } },
    });

    if (students.length === 0) {
      return { success: false, error: "No active students found in this class." };
    }

    const invoiceCount = await prisma.invoice.count();
    const dueDate = new Date(dueDateStr);

    let createdCount = 0;

    await prisma.$transaction(async (tx: any) => {
      for (let i = 0; i < students.length; i++) {
        const student = students[i];
        const invoiceNum = generateInvoiceNumber(invoiceCount + i + 1);

        // Calculate scholarship discount
        const totalScholarship = student.scholarships.reduce((acc: number, s: any) => acc + s.amount, 0);
        const finalAmount = Math.max(0, totalFeeAmount - totalScholarship);

        await tx.invoice.create({
          data: {
            invoiceNumber: invoiceNum,
            studentId: student.id,
            dueDate,
            totalAmount: finalAmount,
            discount: totalScholarship,
            status: "UNPAID",
          },
        });
        createdCount++;
      }
    });

    revalidatePath("/admin/invoices");

    return {
      success: true,
      message: `Generated ${createdCount} invoice(s) for class successfully.`,
    };
  } catch (error: any) {
    return { success: false, error: error.message || "Failed to generate invoices." };
  }
}

export async function recordPayment(payload: any) {
  try {
    const validated = recordPaymentSchema.parse(payload);

    const invoice = await prisma.invoice.findUnique({
      where: { id: validated.invoiceId },
      include: { payments: true },
    });

    if (!invoice) {
      return { success: false, error: "Invoice not found." };
    }

    const currentPaid = invoice.payments.reduce((acc: number, p: any) => acc + p.amountPaid, 0);
    const newPaidTotal = currentPaid + validated.amountPaid;
    const isFullyPaid = newPaidTotal >= invoice.totalAmount;

    await prisma.$transaction([
      prisma.payment.create({
        data: {
          invoiceId: validated.invoiceId,
          amountPaid: validated.amountPaid,
          method: validated.method as any,
          transactionId: validated.transactionId || `TXN-${Date.now()}`,
          receivedBy: validated.receivedBy,
        },
      }),
      prisma.invoice.update({
        where: { id: validated.invoiceId },
        data: {
          status: isFullyPaid ? "PAID" : "PARTIALLY_PAID",
        },
      }),
    ]);

    revalidatePath("/admin/invoices");

    return {
      success: true,
      message: `Payment of $${validated.amountPaid} recorded. Invoice is now ${
        isFullyPaid ? "PAID" : "PARTIALLY PAID"
      }.`,
    };
  } catch (error: any) {
    return { success: false, error: error.message || "Failed to record payment." };
  }
}

export async function flagOverdueInvoices() {
  try {
    const result = await prisma.invoice.updateMany({
      where: {
        status: "UNPAID",
        dueDate: { lt: new Date() },
      },
      data: {
        status: "OVERDUE",
      },
    });

    return { success: true, updatedCount: result.count };
  } catch (error: any) {
    return { success: false, error: error.message };
  }
}
