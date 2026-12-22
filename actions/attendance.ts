"use server";

import { prisma } from "@/lib/prisma";
import { markAttendanceSchema } from "@/lib/validations";
import { revalidatePath } from "next/cache";
import {
  NO_PERMISSION,
  canAccessClass,
  canTeacherAccessClass,
  fail,
  getAccessibleClassIds,
  getTeacherStaff,
  requireActor,
  requireRole,
  requireStaff,
} from "@/lib/authz";

export async function markAttendance(payload: any) {
  try {
    const actor = await requireStaff();
    const validated = markAttendanceSchema.parse(payload);
    const dateObj = new Date(validated.date);

    if (!validated.classId) {
      return { success: false, error: "Class is required to mark attendance." };
    }
    if (!(await canAccessClass(actor, validated.classId))) {
      throw new Error(NO_PERMISSION);
    }

    const studentIds = validated.records.map((r) => r.studentId);
    if (studentIds.length > 0) {
      const studentCount = await prisma.student.count({
        where: { id: { in: studentIds }, classId: validated.classId, isActive: true },
      });
      if (studentCount !== new Set(studentIds).size) {
        return { success: false, error: "A student in this list is not in the selected class." };
      }
    }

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
    return fail(error);
  }
}

async function getOwnStudentId(actorId: string) {
  const student = await prisma.student.findUnique({ where: { userId: actorId }, select: { id: true, classId: true } });
  return student;
}

async function getLinkedStudentIds(parentId: string) {
  const links = await prisma.parentChild.findMany({
    where: { parentId },
    select: { studentId: true },
  });
  return links.map((l) => l.studentId);
}

export async function getAttendanceByClassAndDate(classId: string, dateStr: string) {
  try {
    const actor = await requireActor();
    const specificClass = !!classId && classId !== "all";
    if (specificClass && !(await canAccessClass(actor, classId))) {
      throw new Error(NO_PERMISSION);
    }

    const accessible = await getAccessibleClassIds(actor);
    const where: any = { isActive: true };

    if (specificClass) where.classId = classId;
    else if (accessible !== null) where.classId = { in: accessible };

    if (actor.role === "STUDENT") {
      const own = await getOwnStudentId(actor.id);
      if (!own || (specificClass && own.classId !== classId)) return { success: true, data: [] };
      where.id = own.id;
    } else if (actor.role === "PARENT") {
      const childIds = await getLinkedStudentIds(actor.id);
      if (childIds.length === 0) return { success: true, data: [] };
      where.id = { in: childIds };
    }

    const students = await prisma.student.findMany({
      where,
      include: {
        user: true,
        class: true,
        attendances: true,
      },
      orderBy: { user: { name: "asc" } },
    });

    return { success: true, data: students };
  } catch (error: any) {
    return fail(error);
  }
}

export async function getAttendanceLogs(classId: string, month: number, year: number) {
  try {
    const actor = await requireActor();
    const specificClass = !!classId && classId !== "all";
    if (specificClass && !(await canAccessClass(actor, classId))) {
      throw new Error(NO_PERMISSION);
    }

    const startDate = new Date(year, month - 1, 1);
    const endDate = new Date(year, month, 0, 23, 59, 59);
    const where: any = { date: { gte: startDate, lte: endDate } };

    if (actor.role === "STUDENT") {
      const own = await getOwnStudentId(actor.id);
      if (!own) return { success: true, data: [] };
      where.studentId = own.id;
      if (specificClass && own.classId !== classId) throw new Error(NO_PERMISSION);
    } else if (actor.role === "PARENT") {
      const childIds = await getLinkedStudentIds(actor.id);
      if (childIds.length === 0) return { success: true, data: [] };
      where.studentId = { in: childIds };
    } else {
      const accessible = await getAccessibleClassIds(actor);
      if (specificClass) where.student = { classId };
      else if (accessible !== null) where.student = { classId: { in: accessible } };
    }

    const logs = await prisma.attendance.findMany({
      where,
      include: {
        student: { include: { user: true, class: true } },
      },
      orderBy: [{ date: "asc" }, { student: { user: { name: "asc" } } }],
    });

    return { success: true, data: logs };
  } catch (error: any) {
    return fail(error);
  }
}

export async function getComprehensiveAttendanceOverview(classId?: string) {
  try {
    const actor = await requireRole(["ADMIN", "TEACHER"]);
    const specificClass = !!classId && classId !== "all";
    if (specificClass && !(await canAccessClass(actor, classId))) {
      throw new Error(NO_PERMISSION);
    }
    const accessible = await getAccessibleClassIds(actor);
    const classFilter: any = specificClass
      ? classId
      : accessible !== null
      ? { in: accessible }
      : undefined;

    const dayOfWeekNames = ["SUNDAY", "MONDAY", "TUESDAY", "WEDNESDAY", "THURSDAY", "FRIDAY", "SATURDAY"];
    const currentDayName = dayOfWeekNames[new Date().getDay()];

    const [timetableSlots, students] = await Promise.all([
      prisma.timetable.findMany({
        where: {
          dayOfWeek: currentDayName as any,
          ...(classFilter !== undefined ? { classId: classFilter } : {}),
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
          ...(classFilter !== undefined ? { classId: classFilter } : {}),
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
    return fail(error);
  }
}

export async function getTeacherAssignedClassesAndSubjects(userId: string) {
  try {
    const actor = await requireActor();
    if (actor.role === "TEACHER" && actor.id !== userId) {
      throw new Error(NO_PERMISSION);
    }
    if (actor.role !== "TEACHER" && actor.role !== "ADMIN") {
      throw new Error(NO_PERMISSION);
    }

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
      return { success: false, error: "Staff profile not found." };
    }

    const assignments: { classId: string; className: string; subjectName: string; roleType: string }[] = [];

    if (staff.classManaged) {
      assignments.push({
        classId: staff.classManaged.id,
        className: staff.classManaged.name,
        subjectName: "All Class Subjects (Class Teacher)",
        roleType: "Class Teacher",
      });
    }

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

    return { success: true, data: assignments };
  } catch (error: any) {
    return fail(error);
  }
}
