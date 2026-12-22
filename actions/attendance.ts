"use server";

import { prisma } from "@/lib/prisma";
import { markAttendanceSchema } from "@/lib/validations";
import { revalidatePath } from "next/cache";

export async function markAttendance(payload: any) {
  try {
    const validated = markAttendanceSchema.parse(payload);
    const dateObj = new Date(validated.date);

    const results = await prisma.$transaction(
      validated.records.map((rec) =>
        prisma.attendance.upsert({
          where: {
            studentId_date: {
              studentId: rec.studentId,
              date: dateObj,
            },
          },
          update: {
            status: rec.status,
            remark: rec.remark,
          },
          create: {
            studentId: rec.studentId,
            date: dateObj,
            status: rec.status,
            remark: rec.remark,
          },
        })
      )
    );

    revalidatePath("/teacher/attendance");
    revalidatePath("/admin/attendance");

    return {
      success: true,
      message: `Marked attendance for ${results.length} students on ${validated.date}.`,
    };
  } catch (error: any) {
    return { success: false, error: error.message || "Failed to mark attendance." };
  }
}

export async function getAttendanceByClassAndDate(classId: string, dateStr: string) {
  try {
    const dateObj = new Date(dateStr);
    const students = await prisma.student.findMany({
      where: { ...(classId && classId !== "all" ? { classId } : {}), isActive: true },
      include: {
        user: true,
        class: true,
        attendances: true,
      },
      orderBy: { user: { name: "asc" } },
    });

    return { success: true, data: students };
  } catch (error: any) {
    return { success: false, error: error.message };
  }
}

export async function getAttendanceLogs(classId: string, month: number, year: number) {
  try {
    const startDate = new Date(year, month - 1, 1);
    const endDate = new Date(year, month, 0, 23, 59, 59);

    const logs = await prisma.attendance.findMany({
      where: {
        date: { gte: startDate, lte: endDate },
        ...(classId && classId !== "all" ? { student: { classId } } : {}),
      },
      include: {
        student: { include: { user: true, class: true } },
      },
      orderBy: [{ date: "asc" }, { student: { user: { name: "asc" } } }],
    });

    return { success: true, data: logs };
  } catch (error: any) {
    return { success: false, error: error.message };
  }
}

export async function getComprehensiveAttendanceOverview(classId?: string) {
  try {
    const dayOfWeekNames = ["SUNDAY", "MONDAY", "TUESDAY", "WEDNESDAY", "THURSDAY", "FRIDAY", "SATURDAY"];
    const currentDayName = dayOfWeekNames[new Date().getDay()];

    const [timetableSlots, students] = await Promise.all([
      prisma.timetable.findMany({
        where: {
          dayOfWeek: currentDayName as any,
          ...(classId && classId !== "all" ? { classId } : {}),
        },
        include: {
          class: true,
          teacher: { include: { user: true } },
        },
        orderBy: { startTime: "asc" },
      }),
      prisma.student.findMany({
        where: {
          isActive: true,
          ...(classId && classId !== "all" ? { classId } : {}),
        },
        include: {
          user: true,
          class: true,
          attendances: { orderBy: { date: "desc" } },
        },
        orderBy: { user: { name: "asc" } },
      }),
    ]);

    const now = new Date();
    const currentHour = now.getHours();

    const finishedClasses = timetableSlots.filter((slot) => {
      const hour = parseInt(slot.startTime.split(":")[0]);
      const isPM = slot.startTime.includes("PM") && hour !== 12;
      const hour24 = isPM ? hour + 12 : hour;
      return hour24 <= currentHour;
    });

    const upcomingClasses = timetableSlots.filter((slot) => {
      const hour = parseInt(slot.startTime.split(":")[0]);
      const isPM = slot.startTime.includes("PM") && hour !== 12;
      const hour24 = isPM ? hour + 12 : hour;
      return hour24 > currentHour;
    });

    const studentSummary = students.map((s) => {
      const total = s.attendances.length;
      const present = s.attendances.filter((a) => a.status === "PRESENT").length;
      const absent = s.attendances.filter((a) => a.status === "ABSENT").length;
      const late = s.attendances.filter((a) => a.status === "LATE").length;
      const rate = total > 0 ? ((present / total) * 100).toFixed(1) : "100.0";
      const lastAbsence = s.attendances.find((a) => a.status === "ABSENT" || a.status === "LATE");

      return {
        studentId: s.id,
        name: s.user.name,
        email: s.user.email,
        className: s.class?.name || "Unassigned",
        totalDays: total,
        presentDays: present,
        absentDays: absent,
        lateDays: late,
        attendanceRate: rate,
        lastReason: lastAbsence?.remark || null,
        lastStatus: s.attendances[0]?.status || "PRESENT",
      };
    });

    return {
      success: true,
      data: {
        finishedClasses,
        upcomingClasses,
        studentSummary,
        todayDayName: currentDayName,
      },
    };
  } catch (error: any) {
    return { success: false, error: error.message };
  }
}

export async function getTeacherAssignedClassesAndSubjects(userId: string) {
  try {
    const staff = await prisma.staff.findUnique({
      where: { userId },
      include: {
        classManaged: true,
        timetableSlots: {
          include: { class: true },
        },
      },
    });

    if (!staff) {
      // Fallback for demo: return first class
      const allClasses = await prisma.class.findMany();
      return {
        success: true,
        data: allClasses.map((c) => ({
          classId: c.id,
          className: c.name,
          subjectName: "General Subject",
          roleType: "Assigned Teacher",
        })),
      };
    }

    const assignments: { classId: string; className: string; subjectName: string; roleType: string }[] = [];

    // If Class Teacher, allow marking for their managed class
    if (staff.classManaged) {
      assignments.push({
        classId: staff.classManaged.id,
        className: staff.classManaged.name,
        subjectName: "All Class Subjects (Class Teacher)",
        roleType: "Class Teacher",
      });
    }

    // Add specific subject slots assigned in timetable
    staff.timetableSlots.forEach((slot) => {
      const exists = assignments.some(
        (a) => a.classId === slot.classId && a.subjectName === slot.subjectName
      );
      if (!exists) {
        assignments.push({
          classId: slot.classId,
          className: slot.class.name,
          subjectName: slot.subjectName,
          roleType: "Subject Teacher",
        });
      }
    });

    // If no timetable slots exist yet for this teacher, return all classes with their department subject
    if (assignments.length === 0) {
      const allClasses = await prisma.class.findMany();
      allClasses.forEach((c) => {
        assignments.push({
          classId: c.id,
          className: c.name,
          subjectName: staff.department || "Subject Class",
          roleType: "Department Teacher",
        });
      });
    }

    return { success: true, data: assignments };
  } catch (error: any) {
    return { success: false, error: error.message };
  }
}

