import type { TimetableContext } from "./types";

export async function loadTimetableContext(db: any, weekConfigId: string): Promise<TimetableContext> {
  const week = await db.weekConfig.findUnique({
    where: { id: weekConfigId },
    include: { periods: { orderBy: [{ dayIndex: "asc" }, { periodIndex: "asc" }] } },
  });
  if (!week) throw new Error("Week setup not found.");

  const [classes, staff, subjects, rooms, requirements, combined, assignments, workloads, availability] = await Promise.all([
    db.class.findMany({ orderBy: { name: "asc" } }),
    db.staff.findMany({ include: { user: true }, orderBy: { staffId: "asc" } }),
    db.subject.findMany({ orderBy: [{ gradeLevel: "asc" }, { name: "asc" }] }),
    db.room.findMany({ orderBy: { name: "asc" } }),
    db.subjectRequirement.findMany(),
    db.combinedClass.findMany({ include: { classes: true } }),
    db.teacherAssignment.findMany(),
    db.teacherWorkload.findMany(),
    db.teacherAvailability.findMany(),
  ]);

  const names = {
    classes: Object.fromEntries(classes.map((c: any) => [c.id, c.name])),
    teachers: Object.fromEntries(staff.map((s: any) => [s.id, s.user?.name || s.staffId])),
    subjects: Object.fromEntries(subjects.map((s: any) => [s.id, s.name])),
    rooms: Object.fromEntries(rooms.map((r: any) => [r.id, r.name])),
  } as TimetableContext["names"];

  const requirementRows = requirements.map((r: any) => {
    const assignment = assignments.find((a: any) => a.classId === r.classId && a.subjectId === r.subjectId);
    return {
      id: r.id,
      classId: r.classId,
      subjectId: r.subjectId,
      subjectName: names.subjects[r.subjectId] || "Subject",
      periodsPerWeek: r.periodsPerWeek,
      doublePeriods: r.doublePeriods,
      preferredEarly: r.preferredEarly,
      requiredRoomType: r.requiredRoomType,
      teacherId: assignment?.teacherId || null,
    };
  });

  return {
    daysPerWeek: week.daysPerWeek,
    periodsPerDay: week.periodsPerDay,
    periods: week.periods.map((p: any) => ({
      dayIndex: p.dayIndex,
      periodIndex: p.periodIndex,
      startTime: p.startTime,
      endTime: p.endTime,
      type: p.type,
      label: p.label,
    })),
    requirements: requirementRows,
    combinedClasses: combined.map((c: any) => ({
      id: c.id,
      name: c.name,
      subjectId: c.subjectId,
      subjectName: names.subjects[c.subjectId] || "Subject",
      teacherId: c.teacherId,
      periodsPerWeek: c.periodsPerWeek,
      doublePeriods: c.doublePeriods,
      classIds: c.classes.map((x: any) => x.classId),
      requiredRoomType: c.requiredRoomType,
    })),
    availability: availability.map((a: any) => ({
      teacherId: a.teacherId,
      dayIndex: a.dayIndex,
      periodIndex: a.periodIndex,
      available: a.available,
    })),
    workloads: Object.fromEntries(
      workloads.map((w: any) => [
        w.teacherId,
        { maxPeriodsPerWeek: w.maxPeriodsPerWeek, maxConsecutivePeriods: w.maxConsecutivePeriods },
      ])
    ),
    rooms: rooms.map((r: any) => ({ id: r.id, name: r.name, type: r.type, isActive: r.isActive })),
    names,
  };
}

export async function loadVersionContext(db: any, versionId: string) {
  const version = await db.timetableVersion.findUnique({
    where: { id: versionId },
    include: { lessons: { include: { classes: true } }, weekConfig: true },
  });
  if (!version) throw new Error("Timetable version not found.");
  const ctx = await loadTimetableContext(db, version.weekConfigId);
  const lessons = version.lessons.map((l: any) => ({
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
  return { version, ctx, lessons };
}
