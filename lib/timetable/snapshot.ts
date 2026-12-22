import { loadTimetableContext } from "./context";

export type TimetableSnapshot = {
  term: string;
  versionNumber: number;
  label: string | null;
  publishedAt: string;
  daysPerWeek: number;
  periodsPerDay: number;
  periods: Array<{ dayIndex: number; periodIndex: number; startTime: string; endTime: string; type: string; label: string | null }>;
  classes: Array<{ id: string; name: string; academicYear: string; roomNumber: string | null }>;
  teachers: Array<{ id: string; name: string; staffId: string }>;
  subjects: Array<{ id: string; name: string; code: string | null }>;
  rooms: Array<{ id: string; name: string; type: string }>;
  lessons: Array<{
    id: string;
    subjectId: string | null;
    subjectName: string;
    teacherId: string;
    teacherName: string;
    roomId: string | null;
    roomName: string | null;
    dayIndex: number;
    periodIndex: number;
    length: number;
    classIds: string[];
    classNames: string[];
    combinedClassId: string | null;
  }>;
};

export async function buildSnapshot(db: any, versionId: string, publishedAt = new Date()): Promise<TimetableSnapshot> {
  const version = await db.timetableVersion.findUnique({
    where: { id: versionId },
    include: {
      weekConfig: { include: { periods: { orderBy: [{ dayIndex: "asc" }, { periodIndex: "asc" }] } } },
      lessons: { include: { classes: true } },
    },
  });
  if (!version) throw new Error("Timetable version not found.");

  const [classes, staff, subjects, rooms] = await Promise.all([
    db.class.findMany({ orderBy: { name: "asc" } }),
    db.staff.findMany({ include: { user: true }, orderBy: { staffId: "asc" } }),
    db.subject.findMany({ orderBy: [{ gradeLevel: "asc" }, { name: "asc" }] }),
    db.room.findMany({ orderBy: { name: "asc" } }),
  ]);

  const className = Object.fromEntries(classes.map((c: any) => [c.id, c.name]));
  const teacherName = Object.fromEntries(staff.map((s: any) => [s.id, s.user?.name || s.staffId]));
  const subjectName = Object.fromEntries(subjects.map((s: any) => [s.id, s.name]));
  const roomName = Object.fromEntries(rooms.map((r: any) => [r.id, r.name]));

  return {
    term: version.term,
    versionNumber: version.versionNumber,
    label: version.label,
    publishedAt: publishedAt.toISOString(),
    daysPerWeek: version.weekConfig.daysPerWeek,
    periodsPerDay: version.weekConfig.periodsPerDay,
    periods: version.weekConfig.periods.map((p: any) => ({
      dayIndex: p.dayIndex,
      periodIndex: p.periodIndex,
      startTime: p.startTime,
      endTime: p.endTime,
      type: p.type,
      label: p.label,
    })),
    classes: classes.map((c: any) => ({ id: c.id, name: c.name, academicYear: c.academicYear, roomNumber: c.roomNumber })),
    teachers: staff.map((s: any) => ({ id: s.id, name: s.user?.name || s.staffId, staffId: s.staffId })),
    subjects: subjects.map((s: any) => ({ id: s.id, name: s.name, code: s.code })),
    rooms: rooms.map((r: any) => ({ id: r.id, name: r.name, type: r.type })),
    lessons: version.lessons.map((l: any) => ({
      id: l.id,
      subjectId: l.subjectId,
      subjectName: l.subjectId ? subjectName[l.subjectId] || l.rawSubjectName || "Subject" : l.rawSubjectName || "Unmapped subject",
      teacherId: l.teacherId,
      teacherName: teacherName[l.teacherId] || "Teacher",
      roomId: l.roomId,
      roomName: l.roomId ? roomName[l.roomId] || null : null,
      dayIndex: l.dayIndex,
      periodIndex: l.periodIndex,
      length: l.length,
      classIds: l.classes.map((c: any) => c.classId),
      classNames: l.classes.map((c: any) => className[c.classId] || c.classId),
      combinedClassId: l.combinedClassId,
    })),
  };
}
