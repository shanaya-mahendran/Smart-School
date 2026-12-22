"use server";

import { prisma } from "@/lib/prisma";
import { revalidatePath } from "next/cache";
import { NO_PERMISSION, fail, getAccessibleClassIds, getTeacherStaff, requireActor, requireAdmin } from "@/lib/authz";
import { loadTimetableContext, loadVersionContext } from "@/lib/timetable/context";
import { generateTimetable } from "@/lib/timetable/generator";
import { precheckTimetable, validateTimetable } from "@/lib/timetable/rules";
import { buildSnapshot, type TimetableSnapshot } from "@/lib/timetable/snapshot";
import { ensureDefaultWeekConfig } from "@/lib/timetable/import";
import type { LessonInput, TimetableContext } from "@/lib/timetable/types";

async function loadDraftLessons(db: any, versionId: string): Promise<LessonInput[]> {
  const rows = await db.lesson.findMany({ where: { versionId }, include: { classes: true } });
  return rows.map((l: any) => ({
    id: l.id,
    subjectId: l.subjectId,
    teacherId: l.teacherId,
    roomId: l.roomId,
    dayIndex: l.dayIndex,
    periodIndex: l.periodIndex,
    length: l.length,
    classIds: l.classes.map((c: any) => c.classId),
    combinedClassId: l.combinedClassId,
    rawSubjectName: l.rawSubjectName,
    unresolved: l.unresolved,
  }));
}

function revalidateTimetable() {
  revalidatePath("/admin/timetable");
  revalidatePath("/teacher/timetable");
}

export async function getAllClasses() {
  try {
    const actor = await requireActor();
    const accessible = await getAccessibleClassIds(actor);
    const classes = await prisma.class.findMany({
      where: accessible === null ? undefined : { id: { in: accessible } },
      include: {
        classTeacher: { include: { user: true } },
        _count: { select: { students: true } },
      },
      orderBy: { name: "asc" },
    });
    return { success: true, data: classes };
  } catch (error: any) {
    return fail(error);
  }
}

export async function getTimetableSetup() {
  try {
    await requireAdmin();
    const [weeks, rooms, classes, subjects, staff, requirements, assignments, workloads, availability, combined, versions] =
      await Promise.all([
        prisma.weekConfig.findMany({ include: { periods: { orderBy: [{ dayIndex: "asc" }, { periodIndex: "asc" }] } }, orderBy: { createdAt: "desc" } }),
        prisma.room.findMany({ orderBy: { name: "asc" } }),
        prisma.class.findMany({ orderBy: { name: "asc" } }),
        prisma.subject.findMany({ orderBy: [{ gradeLevel: "asc" }, { name: "asc" }] }),
        prisma.staff.findMany({ include: { user: true }, orderBy: { staffId: "asc" } }),
        prisma.subjectRequirement.findMany(),
        prisma.teacherAssignment.findMany(),
        prisma.teacherWorkload.findMany(),
        prisma.teacherAvailability.findMany(),
        prisma.combinedClass.findMany({ include: { classes: true } }),
        prisma.timetableVersion.findMany({
          orderBy: [{ term: "desc" }, { versionNumber: "desc" }],
          include: { _count: { select: { lessons: true } } },
        }),
      ]);
    return {
      success: true,
      data: { weeks, rooms, classes, subjects, staff, requirements, assignments, workloads, availability, combined, versions },
    };
  } catch (error: any) {
    return fail(error);
  }
}

export async function ensureWeekConfig(term = "Term 1 2027") {
  try {
    await requireAdmin();
    const week = await ensureDefaultWeekConfig(prisma, term);
    return { success: true, data: week };
  } catch (error: any) {
    return fail(error);
  }
}

export async function savePeriod(data: {
  weekConfigId: string;
  dayIndex: number;
  periodIndex: number;
  startTime: string;
  endTime: string;
  type: "LESSON" | "BREAK" | "ASSEMBLY" | "BLOCKED";
  label?: string | null;
}) {
  try {
    await requireAdmin();
    const period = await prisma.period.upsert({
      where: { weekConfigId_dayIndex_periodIndex: { weekConfigId: data.weekConfigId, dayIndex: data.dayIndex, periodIndex: data.periodIndex } },
      update: { startTime: data.startTime, endTime: data.endTime, type: data.type, label: data.label || null },
      create: { ...data, label: data.label || null },
    });
    revalidateTimetable();
    return { success: true, data: period };
  } catch (error: any) {
    return fail(error);
  }
}

export async function saveRoom(data: { id?: string; name: string; type: "CLASSROOM" | "LAB" | "COMPUTER" | "GROUND" | "OTHER"; capacity?: number | null }) {
  try {
    await requireAdmin();
    const name = String(data.name || "").trim();
    if (!name) return { success: false, error: "Room name is required." };
    const room = data.id
      ? await prisma.room.update({ where: { id: data.id }, data: { name, type: data.type, capacity: data.capacity ?? null } })
      : await prisma.room.create({ data: { name, type: data.type, capacity: data.capacity ?? null } });
    return { success: true, data: room };
  } catch (error: any) {
    return fail(error);
  }
}

export async function saveTeacherAssignment(data: { teacherId: string; classId: string; subjectId: string }) {
  try {
    await requireAdmin();
    const assignment = await prisma.teacherAssignment.upsert({
      where: { teacherId_classId_subjectId: data },
      update: {},
      create: data,
    });
    return { success: true, data: assignment };
  } catch (error: any) {
    return fail(error);
  }
}

export async function deleteTeacherAssignment(id: string) {
  try {
    await requireAdmin();
    await prisma.teacherAssignment.delete({ where: { id } });
    return { success: true };
  } catch (error: any) {
    return fail(error);
  }
}

export async function saveTeacherWorkload(data: { teacherId: string; maxPeriodsPerWeek: number; maxConsecutivePeriods: number }) {
  try {
    await requireAdmin();
    if (data.maxPeriodsPerWeek < 1 || data.maxConsecutivePeriods < 1) {
      return { success: false, error: "Workload limits must be at least 1." };
    }
    const workload = await prisma.teacherWorkload.upsert({
      where: { teacherId: data.teacherId },
      update: { maxPeriodsPerWeek: data.maxPeriodsPerWeek, maxConsecutivePeriods: data.maxConsecutivePeriods },
      create: data,
    });
    return { success: true, data: workload };
  } catch (error: any) {
    return fail(error);
  }
}

export async function saveTeacherAvailability(data: {
  teacherId: string;
  entries: Array<{ dayIndex: number; periodIndex: number; available: boolean }>;
}) {
  try {
    await requireAdmin();
    await prisma.$transaction(async (tx) => {
      await tx.teacherAvailability.deleteMany({ where: { teacherId: data.teacherId } });
      if (data.entries.length > 0) {
        await tx.teacherAvailability.createMany({
          data: data.entries.map((e) => ({ teacherId: data.teacherId, ...e })),
        });
      }
    });
    return { success: true };
  } catch (error: any) {
    return fail(error);
  }
}

export async function saveSubjectRequirement(data: {
  id?: string;
  classId: string;
  subjectId: string;
  periodsPerWeek: number;
  doublePeriods: number;
  preferredEarly?: boolean;
  requiredRoomType?: "CLASSROOM" | "LAB" | "COMPUTER" | "GROUND" | "OTHER" | null;
}) {
  try {
    await requireAdmin();
    if (data.periodsPerWeek < 1 || data.doublePeriods < 0) return { success: false, error: "Periods and doubles must be valid." };
    const row = await prisma.subjectRequirement.upsert({
      where: { classId_subjectId: { classId: data.classId, subjectId: data.subjectId } },
      update: {
        periodsPerWeek: data.periodsPerWeek,
        doublePeriods: data.doublePeriods,
        preferredEarly: data.preferredEarly || false,
        requiredRoomType: data.requiredRoomType || null,
      },
      create: {
        classId: data.classId,
        subjectId: data.subjectId,
        periodsPerWeek: data.periodsPerWeek,
        doublePeriods: data.doublePeriods,
        preferredEarly: data.preferredEarly || false,
        requiredRoomType: data.requiredRoomType || null,
      },
    });
    return { success: true, data: row };
  } catch (error: any) {
    return fail(error);
  }
}

export async function saveCombinedClass(data: {
  id?: string;
  name: string;
  subjectId: string;
  teacherId: string;
  periodsPerWeek: number;
  doublePeriods: number;
  classIds: string[];
  requiredRoomType?: "CLASSROOM" | "LAB" | "COMPUTER" | "GROUND" | "OTHER" | null;
}) {
  try {
    await requireAdmin();
    const classIds = Array.from(new Set(data.classIds || []));
    if (!data.name.trim() || classIds.length < 2) return { success: false, error: "Combined class needs a name and at least two classes." };
    const combined = await prisma.combinedClass.create({
      data: {
        name: data.name.trim(),
        subjectId: data.subjectId,
        teacherId: data.teacherId,
        periodsPerWeek: data.periodsPerWeek,
        doublePeriods: data.doublePeriods,
        requiredRoomType: data.requiredRoomType || null,
        classes: { create: classIds.map((classId) => ({ classId })) },
      },
      include: { classes: true },
    });
    return { success: true, data: combined };
  } catch (error: any) {
    return fail(error);
  }
}

export async function createDraftVersion(data: { term: string; weekConfigId: string; label?: string }) {
  try {
    await requireAdmin();
    const term = data.term.trim();
    if (!term) return { success: false, error: "Term is required." };
    const version = await prisma.$transaction(
      async (tx) => {
        const last = await tx.timetableVersion.findFirst({ where: { term }, orderBy: { versionNumber: "desc" } });
        return tx.timetableVersion.create({
          data: {
            term,
            versionNumber: (last?.versionNumber || 0) + 1,
            status: "DRAFT",
            weekConfigId: data.weekConfigId,
            label: data.label?.trim() || null,
          },
        });
      },
      { isolationLevel: "Serializable" }
    );
    return { success: true, data: version };
  } catch (error: any) {
    return fail(error);
  }
}

export async function createDraftFromPublished(versionId: string) {
  try {
    await requireAdmin();
    const version = await prisma.$transaction(
      async (tx) => {
        const source = await tx.timetableVersion.findUnique({
          where: { id: versionId },
          include: { lessons: { include: { classes: true } } },
        });
        if (!source || source.status !== "PUBLISHED") throw new Error("Only a published version can start a new draft.");
        const last = await tx.timetableVersion.findFirst({ where: { term: source.term }, orderBy: { versionNumber: "desc" } });
        const draft = await tx.timetableVersion.create({
          data: {
            term: source.term,
            versionNumber: (last?.versionNumber || 0) + 1,
            status: "DRAFT",
            weekConfigId: source.weekConfigId,
            label: `Draft from version ${source.versionNumber}`,
          },
        });
        for (const l of source.lessons) {
          await tx.lesson.create({
            data: {
              versionId: draft.id,
              subjectId: l.subjectId,
              teacherId: l.teacherId,
              roomId: l.roomId,
              dayIndex: l.dayIndex,
              periodIndex: l.periodIndex,
              length: l.length,
              combinedClassId: l.combinedClassId,
              rawSubjectName: l.rawSubjectName,
              rawStartTime: l.rawStartTime,
              rawEndTime: l.rawEndTime,
              unresolved: l.unresolved,
              classes: { create: l.classes.map((c: any) => ({ classId: c.classId })) },
            },
          });
        }
        return draft;
      },
      { isolationLevel: "Serializable" }
    );
    revalidateTimetable();
    return { success: true, data: version };
  } catch (error: any) {
    return fail(error);
  }
}

export async function getVersionForAdmin(versionId: string) {
  try {
    await requireAdmin();
    const version = await prisma.timetableVersion.findUnique({
      where: { id: versionId },
      include: {
        weekConfig: { include: { periods: { orderBy: [{ dayIndex: "asc" }, { periodIndex: "asc" }] } } },
        lessons: { include: { classes: true, teacher: { include: { user: true } }, subject: true, room: true } },
      },
    });
    if (!version) return { success: false, error: "Version not found." };
    return { success: true, data: version };
  } catch (error: any) {
    return fail(error);
  }
}

export async function validateVersion(versionId: string) {
  try {
    await requireAdmin();
    const { version, ctx, lessons } = await loadVersionContext(prisma, versionId);
    const precheck = precheckTimetable(ctx);
    const validation = validateTimetable(ctx, lessons);
    return {
      success: true,
      data: {
        status: version.status,
        lockVersion: version.lockVersion,
        ok: validation.ok && precheck.length === 0,
        precheck,
        conflicts: validation.conflicts,
        missing: validation.missing,
        workload: validation.workload,
        issues: validation.issues,
      },
    };
  } catch (error: any) {
    return fail(error);
  }
}

export async function generateDraft(versionId: string, expectedLockVersion: number, timeLimitMs = 5000) {
  try {
    await requireAdmin();
    const version = await prisma.timetableVersion.findUnique({ where: { id: versionId } });
    if (!version) return { success: false, error: "Version not found." };
    if (version.status !== "DRAFT") return { success: false, error: "Only a draft can be generated." };
    if (version.lockVersion !== expectedLockVersion) return { success: false, error: "This draft changed. Reload and try again." };

    const ctx = await loadTimetableContext(prisma, version.weekConfigId);
    const result = generateTimetable(ctx, timeLimitMs);
    if (!result.ok) {
      return { success: false, error: result.message, issues: result.issues, timedOut: result.timedOut };
    }

    const updated = await prisma.$transaction(async (tx) => {
      const claim = await tx.timetableVersion.updateMany({
        where: { id: versionId, status: "DRAFT", lockVersion: expectedLockVersion },
        data: { lockVersion: { increment: 1 } },
      });
      if (claim.count === 0) throw new Error("This draft changed. Reload and try again.");
      await tx.lesson.deleteMany({ where: { versionId } });
      for (const l of result.lessons) {
        await tx.lesson.create({
          data: {
            versionId,
            subjectId: l.subjectId,
            teacherId: l.teacherId,
            roomId: l.roomId || null,
            dayIndex: l.dayIndex,
            periodIndex: l.periodIndex,
            length: l.length,
            combinedClassId: l.combinedClassId || null,
            classes: { create: l.classIds.map((classId) => ({ classId })) },
          },
        });
      }
      return tx.timetableVersion.findUnique({ where: { id: versionId } });
    });
    revalidateTimetable();
    return { success: true, message: result.message, data: updated };
  } catch (error: any) {
    return fail(error);
  }
}

export async function moveLesson(
  versionId: string,
  lessonId: string,
  target: { dayIndex: number; periodIndex: number },
  expectedLockVersion: number
) {
  try {
    await requireAdmin();
    const result = await prisma.$transaction(async (tx) => {
      const version = await tx.timetableVersion.findUnique({ where: { id: versionId } });
      if (!version) throw new Error("Version not found.");
      if (version.status !== "DRAFT") throw new Error("Only a draft can be edited.");
      if (version.lockVersion !== expectedLockVersion) throw new Error("This draft changed. Reload and try again.");
      const ctx = await loadTimetableContext(tx, version.weekConfigId);
      const lessons = await loadDraftLessons(tx, versionId);
      const targetLesson = lessons.find((l) => l.id === lessonId);
      if (!targetLesson) throw new Error("Lesson not found.");
      const moved = lessons.map((l) => (l.id === lessonId ? { ...l, dayIndex: target.dayIndex, periodIndex: target.periodIndex } : l));
      const validation = validateTimetable(ctx, moved);
      if (!validation.ok) {
        return { success: false as const, error: validation.issues.map((i) => i.message).join(" "), issues: validation.issues };
      }
      const claim = await tx.timetableVersion.updateMany({
        where: { id: versionId, status: "DRAFT", lockVersion: expectedLockVersion },
        data: { lockVersion: { increment: 1 } },
      });
      if (claim.count === 0) throw new Error("This draft changed. Reload and try again.");
      const updated = await tx.lesson.update({
        where: { id: lessonId },
        data: { dayIndex: target.dayIndex, periodIndex: target.periodIndex },
      });
      return { success: true as const, data: { lesson: updated, lockVersion: expectedLockVersion + 1 } };
    });
    revalidateTimetable();
    return result;
  } catch (error: any) {
    return fail(error);
  }
}

export async function approveVersion(versionId: string, expectedLockVersion: number) {
  try {
    const actor = await requireAdmin();
    const result = await prisma.$transaction(async (tx) => {
      const version = await tx.timetableVersion.findUnique({ where: { id: versionId } });
      if (!version) throw new Error("Version not found.");
      if (version.status !== "DRAFT") throw new Error("Only a draft can be approved.");
      if (version.lockVersion !== expectedLockVersion) throw new Error("This draft changed. Reload and try again.");
      const { ctx, lessons } = await loadVersionContext(tx, versionId);
      const precheck = precheckTimetable(ctx);
      const validation = validateTimetable(ctx, lessons);
      if (precheck.length > 0 || !validation.ok) {
        return {
          success: false as const,
          error: "Fix all clashes, missing periods and workload limits before approval.",
          issues: [...precheck, ...validation.issues],
        };
      }
      const claim = await tx.timetableVersion.updateMany({
        where: { id: versionId, status: "DRAFT", lockVersion: expectedLockVersion },
        data: { status: "APPROVED", approvedById: actor.id, approvedAt: new Date(), lockVersion: { increment: 1 } },
      });
      if (claim.count === 0) throw new Error("This draft changed. Reload and try again.");
      return { success: true as const, data: await tx.timetableVersion.findUnique({ where: { id: versionId } }) };
    });
    revalidateTimetable();
    return result;
  } catch (error: any) {
    return fail(error);
  }
}

export async function publishVersion(versionId: string, expectedLockVersion: number) {
  try {
    const actor = await requireAdmin();
    const result = await prisma.$transaction(
      async (tx) => {
        const version = await tx.timetableVersion.findUnique({ where: { id: versionId } });
        if (!version) throw new Error("Version not found.");
        if (version.status !== "APPROVED") throw new Error("Only an approved version can be published.");
        if (version.lockVersion !== expectedLockVersion) throw new Error("This version changed. Reload and try again.");
        const { ctx, lessons } = await loadVersionContext(tx, versionId);
        const precheck = precheckTimetable(ctx);
        const validation = validateTimetable(ctx, lessons);
        if (precheck.length > 0 || !validation.ok) {
          return {
            success: false as const,
            error: "Fix all clashes, missing periods and workload limits before publishing.",
            issues: [...precheck, ...validation.issues],
          };
        }
        const now = new Date();
        const snapshot = await buildSnapshot(tx, versionId, now);
        const claim = await tx.timetableVersion.updateMany({
          where: { id: versionId, status: "APPROVED", lockVersion: expectedLockVersion },
          data: { status: "PUBLISHED", publishedAt: now, snapshot, lockVersion: { increment: 1 } },
        });
        if (claim.count === 0) throw new Error("This version was already published or changed.");
        await tx.auditLog.create({
          data: {
            actorId: actor.id,
            actorName: actor.name,
            action: "TIMETABLE_PUBLISHED",
            entity: "TimetableVersion",
            entityId: versionId,
            meta: { term: version.term, versionNumber: version.versionNumber },
          },
        });
        return { success: true as const, data: await tx.timetableVersion.findUnique({ where: { id: versionId } }) };
      },
      { isolationLevel: "Serializable" }
    );
    revalidateTimetable();
    return result;
  } catch (error: any) {
    return fail(error);
  }
}

async function latestPublished(db: any, term?: string) {
  return db.timetableVersion.findFirst({
    where: { status: "PUBLISHED", ...(term ? { term } : {}) },
    orderBy: [{ publishedAt: "desc" }, { versionNumber: "desc" }],
  });
}

export async function getPublishedClassTimetable(classId: string, term?: string) {
  try {
    await requireAdmin();
    const version = await latestPublished(prisma, term);
    if (!version || !version.snapshot) return { success: false, error: "No published timetable found." };
    const snapshot = version.snapshot as TimetableSnapshot;
    return {
      success: true,
      data: {
        snapshot: {
          ...snapshot,
          lessons: snapshot.lessons.filter((l) => l.classIds.includes(classId)),
        },
      },
    };
  } catch (error: any) {
    return fail(error);
  }
}

export async function getPublishedTeacherTimetable(teacherId: string, term?: string) {
  try {
    const actor = await requireActor();
    if (actor.role === "TEACHER") {
      const staff = await getTeacherStaff(actor);
      if (!staff || staff.id !== teacherId) throw new Error(NO_PERMISSION);
    } else if (actor.role !== "ADMIN") {
      throw new Error(NO_PERMISSION);
    }
    const version = await latestPublished(prisma, term);
    if (!version || !version.snapshot) return { success: false, error: "No published timetable found." };
    const snapshot = version.snapshot as TimetableSnapshot;
    return {
      success: true,
      data: {
        snapshot: {
          ...snapshot,
          lessons: snapshot.lessons.filter((l) => l.teacherId === teacherId),
        },
      },
    };
  } catch (error: any) {
    return fail(error);
  }
}

export async function getTimetableForClass(classId: string) {
  try {
    await requireAdmin();
    const version = await latestPublished(prisma);
    if (!version || !version.snapshot) return { success: false, error: "No published timetable found." };
    const snapshot = version.snapshot as TimetableSnapshot;
    const lessons = snapshot.lessons.filter((l) => l.classIds.includes(classId));
    return {
      success: true,
      data: lessons.map((l) => ({
        id: l.id,
        dayOfWeek: ["MONDAY", "TUESDAY", "WEDNESDAY", "THURSDAY", "FRIDAY", "SATURDAY", "SUNDAY"][l.dayIndex],
        dayIndex: l.dayIndex,
        periodIndex: l.periodIndex,
        startTime: snapshot.periods.find((p) => p.dayIndex === l.dayIndex && p.periodIndex === l.periodIndex)?.startTime || "",
        endTime: snapshot.periods.find((p) => p.dayIndex === l.dayIndex && p.periodIndex === l.periodIndex + l.length - 1)?.endTime || "",
        subjectName: l.subjectName,
        teacherName: l.teacherName,
        teacherId: l.teacherId,
        roomName: l.roomName,
        length: l.length,
      })),
    };
  } catch (error: any) {
    return fail(error);
  }
}

export async function getTeacherTimetable(teacherId: string) {
  return getPublishedTeacherTimetable(teacherId);
}

export async function getPublishedVersions() {
  try {
    await requireAdmin();
    const versions = await prisma.timetableVersion.findMany({
      where: { status: "PUBLISHED" },
      orderBy: [{ publishedAt: "desc" }],
    });
    return { success: true, data: versions };
  } catch (error: any) {
    return fail(error);
  }
}

/** Small helper for tests and server actions. */
export async function validateVersionInTransaction(db: any, versionId: string) {
  const { ctx, lessons } = await loadVersionContext(db, versionId);
  return { precheck: precheckTimetable(ctx), validation: validateTimetable(ctx, lessons) };
}

export type { TimetableContext };
