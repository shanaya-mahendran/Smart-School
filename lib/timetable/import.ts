const DAY_INDEX: Record<string, number> = {
  MONDAY: 0,
  TUESDAY: 1,
  WEDNESDAY: 2,
  THURSDAY: 3,
  FRIDAY: 4,
  SATURDAY: 5,
  SUNDAY: 6,
};

export const DEFAULT_PERIOD_TIMES: Array<{ startTime: string; endTime: string }> = [
  { startTime: "08:00 AM", endTime: "08:45 AM" },
  { startTime: "09:00 AM", endTime: "09:45 AM" },
  { startTime: "10:00 AM", endTime: "10:45 AM" },
  { startTime: "11:00 AM", endTime: "11:45 AM" },
  { startTime: "12:00 PM", endTime: "12:45 PM" },
  { startTime: "01:00 PM", endTime: "01:45 PM" },
  { startTime: "02:00 PM", endTime: "02:45 PM" },
  { startTime: "03:00 PM", endTime: "03:45 PM" },
];

export async function ensureDefaultWeekConfig(db: any, term = "Term 1 2027") {
  const existing = await db.weekConfig.findFirst({ where: { term, name: "Default week" }, include: { periods: true } });
  if (existing) return existing;
  const week = await db.weekConfig.create({
    data: {
      name: "Default week",
      term,
      daysPerWeek: 5,
      periodsPerDay: 8,
      periods: {
        create: Array.from({ length: 5 }).flatMap((_, dayIndex) =>
          DEFAULT_PERIOD_TIMES.map((time, periodIndex) => ({
            dayIndex,
            periodIndex,
            startTime: time.startTime,
            endTime: time.endTime,
            type: "LESSON" as const,
            label: `Period ${periodIndex + 1}`,
          }))
        ),
      },
    },
    include: { periods: true },
  });
  return week;
}

export type ImportIssue = {
  legacyId: string;
  classId: string;
  className: string | null;
  subjectName: string;
  dayOfWeek: string;
  startTime: string;
  endTime: string;
  issues: string[];
};

export async function importLegacyTimetable(
  db: any,
  opts: { term?: string; versionNumber?: number; label?: string } = {}
) {
  const term = opts.term || "Term 1 2027";
  const versionNumber = opts.versionNumber || 1;
  const label = opts.label || "Imported legacy timetable";

  return db.$transaction(async (tx: any) => {
    const week = await ensureDefaultWeekConfig(tx, term);
    const existing = await tx.timetableVersion.findUnique({
      where: { term_versionNumber: { term, versionNumber } },
    });
    if (existing) {
      return { versionId: existing.id, totalRows: 0, mappedRows: 0, issues: (existing.importIssues as ImportIssue[]) || [], alreadyExists: true };
    }

    const version = await tx.timetableVersion.create({
      data: { term, versionNumber, status: "DRAFT", weekConfigId: week.id, label },
    });

    const [legacyRows, subjects, classes, periods] = await Promise.all([
      tx.timetable.findMany({ orderBy: [{ dayOfWeek: "asc" }, { startTime: "asc" }, { classId: "asc" }] }),
      tx.subject.findMany(),
      tx.class.findMany({ select: { id: true, name: true } }),
      tx.period.findMany({ where: { weekConfigId: week.id } }),
    ]);

    const className = Object.fromEntries(classes.map((c: any) => [c.id, c.name]));
    const periodByKey = new Map<string, any>();
    for (const p of periods) {
      const key = `${p.dayIndex}|${p.startTime.trim().toLowerCase()}|${p.endTime.trim().toLowerCase()}`;
      periodByKey.set(key, p);
    }
    const subjectByName = new Map<string, any>();
    for (const s of subjects) subjectByName.set(String(s.name).trim().toLowerCase(), s);

    const issues: ImportIssue[] = [];
    let mappedRows = 0;

    for (const row of legacyRows) {
      const rowIssues: string[] = [];
      const dayIndex = DAY_INDEX[row.dayOfWeek] ?? 0;
      if (dayIndex >= week.daysPerWeek) {
        rowIssues.push(`Day ${row.dayOfWeek} is outside the configured ${week.daysPerWeek}-day week.`);
      }
      const subject = subjectByName.get(String(row.subjectName).trim().toLowerCase());
      if (!subject) {
        rowIssues.push(`Subject "${row.subjectName}" does not match a subject name exactly.`);
      }
      const period = periodByKey.get(`${dayIndex}|${row.startTime.trim().toLowerCase()}|${row.endTime.trim().toLowerCase()}`);
      if (!period) {
        rowIssues.push(
          `Time "${row.dayOfWeek} ${row.startTime}-${row.endTime}" does not match a configured period.`
        );
      }
      if (rowIssues.length > 0) {
        issues.push({
          legacyId: row.id,
          classId: row.classId,
          className: className[row.classId] || null,
          subjectName: row.subjectName,
          dayOfWeek: row.dayOfWeek,
          startTime: row.startTime,
          endTime: row.endTime,
          issues: rowIssues,
        });
      } else {
        mappedRows += 1;
      }

      const lesson = await tx.lesson.create({
        data: {
          versionId: version.id,
          subjectId: subject?.id || null,
          teacherId: row.teacherId,
          dayIndex,
          periodIndex: period?.periodIndex ?? -1,
          length: 1,
          rawSubjectName: row.subjectName,
          rawStartTime: row.startTime,
          rawEndTime: row.endTime,
          unresolved: rowIssues.length > 0,
          classes: { create: [{ classId: row.classId }] },
        },
      });
      void lesson;
    }

    await tx.timetableVersion.update({
      where: { id: version.id },
      data: { importIssues: issues },
    });

    return { versionId: version.id, totalRows: legacyRows.length, mappedRows, issues, alreadyExists: false };
  });
}
