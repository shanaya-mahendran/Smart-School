"use server";

import { prisma } from "@/lib/prisma";
import { fail, requireAdmin } from "@/lib/authz";

export async function getDashboardAnalytics() {
  try {
    await requireAdmin();
    const [
      totalStudents,
      activeStaff,
      paidAggregate,
      overdueInvoices,
      attendanceGroup,
      recentPayments,
      studentsByClass,
    ] = await Promise.all([
      prisma.student.count({ where: { isActive: true } }),
      prisma.staff.count(),
      prisma.payment.aggregate({ _sum: { amountPaid: true } }),
      prisma.invoice.findMany({
        where: { status: { in: ["OVERDUE", "UNPAID"] } },
        select: { totalAmount: true },
      }),
      prisma.attendance.groupBy({
        by: ["status"],
        _count: { status: true },
      }),
      prisma.payment.findMany({
        select: { amountPaid: true, paymentDate: true },
        orderBy: { paymentDate: "asc" },
      }),
      prisma.class.findMany({
        include: { _count: { select: { students: true } } },
      }),
    ]);

    const overdueTotal = overdueInvoices.reduce((acc, inv) => acc + inv.totalAmount, 0);

    const totalAttRecords = attendanceGroup.reduce((acc, g) => acc + g._count.status, 0);
    const attendancePie =
      totalAttRecords > 0
        ? [
            {
              name: "Present",
              value: Math.round(((attendanceGroup.find((g) => g.status === "PRESENT")?._count.status || 0) / totalAttRecords) * 100),
              color: "#10B981",
            },
            {
              name: "Absent",
              value: Math.round(((attendanceGroup.find((g) => g.status === "ABSENT")?._count.status || 0) / totalAttRecords) * 100),
              color: "#EF4444",
            },
            {
              name: "Late",
              value: Math.round(((attendanceGroup.find((g) => g.status === "LATE")?._count.status || 0) / totalAttRecords) * 100),
              color: "#F59E0B",
            },
          ]
        : [];

    const revenueByMonth = new Map<string, number>();
    recentPayments.forEach((p) => {
      const month = new Date(p.paymentDate).toLocaleString("en-US", { month: "short", year: "numeric" });
      revenueByMonth.set(month, (revenueByMonth.get(month) || 0) + p.amountPaid);
    });
    const revenueData = Array.from(revenueByMonth.entries()).map(([month, collected]) => ({
      month,
      collected,
    }));

    let cumulative = 0;
    const enrollmentData = studentsByClass.map((c) => {
      cumulative += c._count.students;
      return {
        month: c.name,
        students: cumulative,
        sectionCount: c._count.students,
      };
    });

    return {
      success: true,
      data: {
        totalStudents,
        activeStaff,
        monthlyRevenue: paidAggregate._sum.amountPaid || 400,
        overdueCount: overdueInvoices.length,
        overdueTotal,
        attendancePie,
        revenueData,
        enrollmentData: enrollmentData.length > 0 ? enrollmentData : [{ month: "Grade 10-A", students: totalStudents }],
      },
    };
  } catch (error: any) {
    return fail(error);
  }
}
