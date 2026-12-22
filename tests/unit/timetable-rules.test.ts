import { describe, expect, it } from "@jest/globals";
import { generateTimetable } from "@/lib/timetable/generator";
import { precheckTimetable, validateTimetable } from "@/lib/timetable/rules";
import type { LessonInput, PeriodDef, TimetableContext } from "@/lib/timetable/types";

function week(overrides: Partial<Record<string, string>> = {}) {
  const periods: PeriodDef[] = [];
  for (let d = 0; d < 5; d++) {
    for (let p = 0; p < 8; p++) {
      const key = `${d}:${p}`;
      periods.push({
        dayIndex: d,
        periodIndex: p,
        startTime: `P${p}`,
        endTime: `P${p + 1}`,
        type: (overrides[key] as any) || "LESSON",
      });
    }
  }
  return periods;
}

function baseCtx(overrides: Partial<TimetableContext> = {}): TimetableContext {
  const ctx: TimetableContext = {
    daysPerWeek: 5,
    periodsPerDay: 8,
    periods: week(),
    requirements: [
      { id: "req1", classId: "c1", subjectId: "s1", subjectName: "Math", periodsPerWeek: 2, doublePeriods: 1, preferredEarly: true, teacherId: "t1", requiredRoomType: "LAB" },
    ],
    combinedClasses: [],
    availability: [],
    workloads: { t1: { maxPeriodsPerWeek: 30, maxConsecutivePeriods: 4 } },
    rooms: [
      { id: "rLab", name: "Lab", type: "LAB", isActive: true },
      { id: "rClass", name: "Class", type: "CLASSROOM", isActive: true },
    ],
    names: {
      classes: { c1: "Class 1", c2: "Class 2" },
      teachers: { t1: "Teacher 1", t2: "Teacher 2", t3: "Teacher 3", t4: "Teacher 4" },
      subjects: { s1: "Math", s2: "Science", s3: "English", s4: "Music" },
      rooms: { rLab: "Lab", rClass: "Class" },
    },
  };
  return { ...ctx, ...overrides };
}

const validDouble: LessonInput = {
  id: "l1",
  subjectId: "s1",
  teacherId: "t1",
  roomId: "rLab",
  dayIndex: 0,
  periodIndex: 0,
  length: 2,
  classIds: ["c1"],
  requiredRoomType: "LAB",
};

describe("timetable hard rules", () => {
  it("accepts a valid double lesson", () => {
    const res = validateTimetable(baseCtx(), [validDouble]);
    expect(res.ok).toBe(true);
    expect(res.issues).toEqual([]);
  });

  it("rejects class, teacher and room double booking", () => {
    const ctx = baseCtx({
      requirements: [
        { id: "req1", classId: "c1", subjectId: "s1", subjectName: "Math", periodsPerWeek: 1, doublePeriods: 0, preferredEarly: false, teacherId: "t1" },
        { id: "req2", classId: "c1", subjectId: "s2", subjectName: "Science", periodsPerWeek: 1, doublePeriods: 0, preferredEarly: false, teacherId: "t2" },
        { id: "req3", classId: "c2", subjectId: "s2", subjectName: "Science", periodsPerWeek: 1, doublePeriods: 0, preferredEarly: false, teacherId: "t2" },
      ],
    });
    const lessons: LessonInput[] = [
      { id: "a", subjectId: "s1", teacherId: "t1", roomId: "rLab", dayIndex: 0, periodIndex: 0, length: 1, classIds: ["c1"] },
      { id: "b", subjectId: "s2", teacherId: "t2", roomId: "rLab", dayIndex: 0, periodIndex: 0, length: 1, classIds: ["c1"] },
    ];
    const res = validateTimetable(ctx, lessons);
    expect(res.conflicts.some((i) => i.code === "CLASS_CLASH")).toBe(true);
    expect(res.conflicts.some((i) => i.code === "ROOM_CLASH")).toBe(true);

    const teacherClash = validateTimetable(ctx, [
      { id: "a", subjectId: "s1", teacherId: "t1", roomId: "rLab", dayIndex: 0, periodIndex: 0, length: 1, classIds: ["c1"] },
      { id: "b", subjectId: "s1", teacherId: "t1", roomId: "rClass", dayIndex: 0, periodIndex: 0, length: 1, classIds: ["c2"] },
    ]);
    expect(teacherClash.conflicts.some((i) => i.code === "TEACHER_CLASH")).toBe(true);
  });

  it("rejects unavailable teachers, assembly periods and doubles across a break", () => {
    const ctx = baseCtx({ availability: [{ teacherId: "t1", dayIndex: 0, periodIndex: 0, available: false }] });
    const res = validateTimetable(ctx, [validDouble]);
    expect(res.conflicts.some((i) => i.code === "TEACHER_UNAVAILABLE")).toBe(true);

    const assemblyCtx = baseCtx({ periods: week({ "0:0": "ASSEMBLY" }) });
    const assembly = validateTimetable(assemblyCtx, [validDouble]);
    expect(assembly.conflicts.some((i) => i.code === "BLOCKED_PERIOD")).toBe(true);

    const breakCtx = baseCtx({ periods: week({ "0:1": "BREAK" }) });
    const acrossBreak = validateTimetable(breakCtx, [validDouble]);
    expect(acrossBreak.conflicts.some((i) => i.code === "BLOCKED_PERIOD")).toBe(true);
  });

  it("rejects workload and consecutive-period limit breaks", () => {
    const ctx = baseCtx({
      workloads: { t1: { maxPeriodsPerWeek: 1, maxConsecutivePeriods: 1 } },
      requirements: [
        { id: "req1", classId: "c1", subjectId: "s1", subjectName: "Math", periodsPerWeek: 2, doublePeriods: 0, preferredEarly: false, teacherId: "t1" },
      ],
    });
    const lessons: LessonInput[] = [
      { id: "a", subjectId: "s1", teacherId: "t1", roomId: "rLab", dayIndex: 0, periodIndex: 0, length: 1, classIds: ["c1"] },
      { id: "b", subjectId: "s1", teacherId: "t1", roomId: "rLab", dayIndex: 0, periodIndex: 1, length: 1, classIds: ["c1"] },
    ];
    const res = validateTimetable(ctx, lessons);
    expect(res.workload.some((i) => i.code === "WORKLOAD")).toBe(true);
    expect(res.workload.some((i) => i.code === "CONSECUTIVE")).toBe(true);
  });

  it("rejects wrong room type and missing periods", () => {
    const wrongRoom = validateTimetable(baseCtx(), [{ ...validDouble, roomId: "rClass" }]);
    expect(wrongRoom.conflicts.some((i) => i.code === "ROOM_TYPE")).toBe(true);

    const missing = validateTimetable(baseCtx(), []);
    expect(missing.missing.some((i) => i.code === "MISSING_PERIODS")).toBe(true);
  });

  it("reports impossible inputs before generation", () => {
    const noTeacher = baseCtx({
      requirements: [{ ...baseCtx().requirements[0], teacherId: null }],
    });
    expect(precheckTimetable(noTeacher).some((i) => i.code === "NO_TEACHER_ASSIGNED")).toBe(true);

    const overCapacity = baseCtx({
      periods: week({ "0:0": "ASSEMBLY" }),
      requirements: [{ ...baseCtx().requirements[0], periodsPerWeek: 40, doublePeriods: 0 }],
    });
    expect(precheckTimetable(overCapacity).some((i) => i.code === "CLASS_OVER_CAPACITY")).toBe(true);

    const unavailable = baseCtx({
      requirements: [{ ...baseCtx().requirements[0], periodsPerWeek: 10, doublePeriods: 0 }],
      availability: Array.from({ length: 5 }).flatMap((_, d) =>
        Array.from({ length: 8 }).map((__, p) => ({ teacherId: "t1", dayIndex: d, periodIndex: p, available: d === 0 && p < 4 }))
      ),
    });
    expect(precheckTimetable(unavailable).some((i) => i.code === "TEACHER_UNAVAILABLE")).toBe(true);
  });

  it("generates a valid timetable with doubles, a combined class and a part-time teacher", () => {
    const ctx = baseCtx({
      requirements: [
        { id: "r1", classId: "c1", subjectId: "s1", subjectName: "Math", periodsPerWeek: 4, doublePeriods: 1, preferredEarly: true, teacherId: "t1" },
        { id: "r2", classId: "c1", subjectId: "s2", subjectName: "Science", periodsPerWeek: 2, doublePeriods: 0, preferredEarly: false, teacherId: "t2", requiredRoomType: "LAB" },
        { id: "r3", classId: "c2", subjectId: "s1", subjectName: "Math", periodsPerWeek: 4, doublePeriods: 1, preferredEarly: true, teacherId: "t1" },
        { id: "r4", classId: "c2", subjectId: "s2", subjectName: "Science", periodsPerWeek: 2, doublePeriods: 0, preferredEarly: false, teacherId: "t2", requiredRoomType: "LAB" },
      ],
      combinedClasses: [
        { id: "comb1", name: "Music combined", subjectId: "s4", subjectName: "Music", teacherId: "t4", periodsPerWeek: 2, doublePeriods: 0, classIds: ["c1", "c2"] },
      ],
      availability: Array.from({ length: 5 }).flatMap((_, d) =>
        Array.from({ length: 8 }).map((__, p) => ({ teacherId: "t4", dayIndex: d, periodIndex: p, available: d === 4 && p >= 6 }))
      ),
      workloads: {
        t1: { maxPeriodsPerWeek: 8, maxConsecutivePeriods: 4 },
        t2: { maxPeriodsPerWeek: 4, maxConsecutivePeriods: 4 },
        t4: { maxPeriodsPerWeek: 2, maxConsecutivePeriods: 2 },
      },
    });
    const result = generateTimetable(ctx, 5000);
    expect(result.ok).toBe(true);
    if (!result.ok) return;
    expect(validateTimetable(ctx, result.lessons).ok).toBe(true);

    const combined = result.lessons.filter((l) => l.combinedClassId === "comb1");
    expect(combined).toHaveLength(2);
    expect(combined.every((l) => l.classIds.length === 2)).toBe(true);
    expect(combined.every((l) => l.dayIndex === 4 && l.periodIndex >= 6)).toBe(true);

    const math = result.lessons.filter((l) => l.subjectId === "s1" && l.classIds.includes("c1"));
    expect(math).toHaveLength(3); // one double + two singles
    expect(math.filter((l) => l.length === 2)).toHaveLength(1);
    for (const lesson of result.lessons.filter((l) => l.length === 2)) {
      const next = ctx.periods.find((p) => p.dayIndex === lesson.dayIndex && p.periodIndex === lesson.periodIndex + 1);
      expect(next?.type).toBe("LESSON");
    }
  });
});
