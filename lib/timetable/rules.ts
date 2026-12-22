import {
  lessonSlots,
  periodKey,
  type LessonInput,
  type TimetableContext,
  type ValidationIssue,
  type ValidationResult,
} from "./types";

function periodMap(ctx: TimetableContext) {
  const map = new Map<string, TimetableContext["periods"][number]>();
  for (const p of ctx.periods) map.set(periodKey(p.dayIndex, p.periodIndex), p);
  return map;
}

function availabilityMap(ctx: TimetableContext) {
  const map = new Map<string, boolean>();
  for (const a of ctx.availability) {
    map.set(`${a.teacherId}:${a.dayIndex}:${a.periodIndex}`, a.available);
  }
  return map;
}

function issue(partial: ValidationIssue): ValidationIssue {
  return partial;
}

/** Checks the hard rules that every draft and every published version must pass. */
export function validateTimetable(ctx: TimetableContext, lessons: LessonInput[]): ValidationResult {
  const conflicts: ValidationIssue[] = [];
  const missing: ValidationIssue[] = [];
  const workload: ValidationIssue[] = [];
  const periods = periodMap(ctx);
  const available = availabilityMap(ctx);

  const classOccupancy = new Map<string, string>();
  const teacherOccupancy = new Map<string, string>();
  const roomOccupancy = new Map<string, string>();
  const teacherPeriods = new Map<string, number>();
  const teacherDaySlots = new Map<string, Set<number>>();
  const actualByClassSubject = new Map<string, number>();
  const doubleByClassSubject = new Map<string, number>();
  const actualCombined = new Map<string, number>();
  const doubleCombined = new Map<string, number>();

  for (const lesson of lessons) {
    const lessonId = lesson.id || "unsaved";
    const length = Number(lesson.length || 1);
    const subjectName = lesson.subjectId ? ctx.names.subjects[lesson.subjectId] || lesson.subjectId : lesson.rawSubjectName || "Unknown subject";

    if (length !== 1 && length !== 2) {
      conflicts.push(issue({ code: "BAD_LENGTH", message: `Lesson length must be 1 or 2 periods (${subjectName}).`, lessonId }));
    }
    if (!lesson.teacherId) {
      conflicts.push(issue({ code: "NO_TEACHER", message: `Lesson has no teacher (${subjectName}).`, lessonId }));
    }
    if (!lesson.classIds || lesson.classIds.length === 0) {
      conflicts.push(issue({ code: "NO_CLASS", message: `Lesson has no class (${subjectName}).`, lessonId }));
    }

    const slots = lessonSlots({ dayIndex: lesson.dayIndex, periodIndex: lesson.periodIndex, length });
    for (const slot of slots) {
      if (slot.dayIndex < 0 || slot.dayIndex >= ctx.daysPerWeek || slot.periodIndex < 0 || slot.periodIndex >= ctx.periodsPerDay) {
        conflicts.push(issue({ code: "OUT_OF_WEEK", message: `${subjectName} is outside the configured week.`, lessonId, dayIndex: slot.dayIndex, periodIndex: slot.periodIndex }));
        continue;
      }
      const def = periods.get(periodKey(slot.dayIndex, slot.periodIndex));
      if (!def || def.type !== "LESSON") {
        conflicts.push(issue({
          code: "BLOCKED_PERIOD",
          message: `${subjectName} is placed in a non-lesson period (${def?.label || def?.type || "missing period"}).`,
          lessonId,
          dayIndex: slot.dayIndex,
          periodIndex: slot.periodIndex,
        }));
      }

      for (const classId of lesson.classIds) {
        const key = `${classId}:${periodKey(slot.dayIndex, slot.periodIndex)}`;
        const existing = classOccupancy.get(key);
        if (existing && existing !== lessonId) {
          conflicts.push(issue({
            code: "CLASS_CLASH",
            message: `${ctx.names.classes[classId] || classId} is booked twice on day ${slot.dayIndex + 1}, period ${slot.periodIndex + 1}.`,
            lessonId,
            classId,
            dayIndex: slot.dayIndex,
            periodIndex: slot.periodIndex,
          }));
        } else {
          classOccupancy.set(key, lessonId);
        }
      }

      if (lesson.teacherId) {
        const key = `${lesson.teacherId}:${periodKey(slot.dayIndex, slot.periodIndex)}`;
        const existing = teacherOccupancy.get(key);
        if (existing && existing !== lessonId) {
          conflicts.push(issue({
            code: "TEACHER_CLASH",
            message: `${ctx.names.teachers[lesson.teacherId] || lesson.teacherId} is booked twice on day ${slot.dayIndex + 1}, period ${slot.periodIndex + 1}.`,
            lessonId,
            teacherId: lesson.teacherId,
            dayIndex: slot.dayIndex,
            periodIndex: slot.periodIndex,
          }));
        } else {
          teacherOccupancy.set(key, lessonId);
        }
        if (available.get(`${lesson.teacherId}:${slot.dayIndex}:${slot.periodIndex}`) === false) {
          conflicts.push(issue({
            code: "TEACHER_UNAVAILABLE",
            message: `${ctx.names.teachers[lesson.teacherId] || lesson.teacherId} is not available on day ${slot.dayIndex + 1}, period ${slot.periodIndex + 1}.`,
            lessonId,
            teacherId: lesson.teacherId,
            dayIndex: slot.dayIndex,
            periodIndex: slot.periodIndex,
          }));
        }
      }

      if (lesson.roomId) {
        const key = `${lesson.roomId}:${periodKey(slot.dayIndex, slot.periodIndex)}`;
        const existing = roomOccupancy.get(key);
        if (existing && existing !== lessonId) {
          conflicts.push(issue({
            code: "ROOM_CLASH",
            message: `${ctx.names.rooms[lesson.roomId] || lesson.roomId} is booked twice on day ${slot.dayIndex + 1}, period ${slot.periodIndex + 1}.`,
            lessonId,
            dayIndex: slot.dayIndex,
            periodIndex: slot.periodIndex,
          }));
        } else {
          roomOccupancy.set(key, lessonId);
        }
      }
    }

    if (lesson.roomId && lesson.requiredRoomType) {
      const room = ctx.rooms.find((r) => r.id === lesson.roomId);
      if (!room || room.type !== lesson.requiredRoomType) {
        conflicts.push(issue({
          code: "ROOM_TYPE",
          message: `${subjectName} needs a ${lesson.requiredRoomType} room.`,
          lessonId,
        }));
      }
    }
    if (!lesson.roomId && lesson.requiredRoomType) {
      conflicts.push(issue({ code: "ROOM_MISSING", message: `${subjectName} needs a ${lesson.requiredRoomType} room.`, lessonId }));
    }

    if (lesson.teacherId) {
      teacherPeriods.set(lesson.teacherId, (teacherPeriods.get(lesson.teacherId) || 0) + length);
      const daySet = teacherDaySlots.get(`${lesson.teacherId}:${lesson.dayIndex}`) || new Set<number>();
      for (const slot of slots) daySet.add(slot.periodIndex);
      teacherDaySlots.set(`${lesson.teacherId}:${lesson.dayIndex}`, daySet);
    }

    for (const classId of lesson.classIds) {
      const key = `${classId}:${lesson.subjectId || "raw"}`;
      actualByClassSubject.set(key, (actualByClassSubject.get(key) || 0) + length);
      if (length === 2) doubleByClassSubject.set(key, (doubleByClassSubject.get(key) || 0) + 1);
    }
    if (lesson.combinedClassId) {
      actualCombined.set(lesson.combinedClassId, (actualCombined.get(lesson.combinedClassId) || 0) + length);
      if (length === 2) doubleCombined.set(lesson.combinedClassId, (doubleCombined.get(lesson.combinedClassId) || 0) + 1);
    }
  }

  // Required periods for every class and subject.
  for (const req of ctx.requirements) {
    const subjectName = ctx.names.subjects[req.subjectId] || req.subjectName;
    const className = ctx.names.classes[req.classId] || req.classId;
    if (!req.teacherId) {
      missing.push(issue({
        code: "NO_TEACHER_ASSIGNED",
        message: `${className} ${subjectName} has no teacher assigned.`,
        classId: req.classId,
        subjectId: req.subjectId,
      }));
    }
    if (req.periodsPerWeek < req.doublePeriods * 2) {
      missing.push(issue({
        code: "BAD_DOUBLES",
        message: `${className} ${subjectName} asks for more double periods than total periods.`,
        classId: req.classId,
        subjectId: req.subjectId,
      }));
    }
    const key = `${req.classId}:${req.subjectId}`;
    const actual = actualByClassSubject.get(key) || 0;
    if (actual !== req.periodsPerWeek) {
      missing.push(issue({
        code: actual < req.periodsPerWeek ? "MISSING_PERIODS" : "EXTRA_PERIODS",
        message: `${className} ${subjectName} needs ${req.periodsPerWeek} period(s), has ${actual}.`,
        classId: req.classId,
        subjectId: req.subjectId,
      }));
    }
    const doubles = doubleByClassSubject.get(key) || 0;
    if (doubles !== req.doublePeriods) {
      missing.push(issue({
        code: "DOUBLE_MISMATCH",
        message: `${className} ${subjectName} needs ${req.doublePeriods} double period(s), has ${doubles}.`,
        classId: req.classId,
        subjectId: req.subjectId,
      }));
    }
  }

  for (const combined of ctx.combinedClasses) {
    const subjectName = ctx.names.subjects[combined.subjectId] || combined.subjectName;
    if (!combined.teacherId) {
      missing.push(issue({ code: "NO_TEACHER_ASSIGNED", message: `Combined class ${combined.name} has no teacher.`, subjectId: combined.subjectId }));
    }
    if (combined.classIds.length < 2) {
      missing.push(issue({ code: "COMBINED_ONE_CLASS", message: `Combined class ${combined.name} needs at least two classes.` }));
    }
    const actual = actualCombined.get(combined.id) || 0;
    if (actual !== combined.periodsPerWeek) {
      missing.push(issue({
        code: actual < combined.periodsPerWeek ? "MISSING_PERIODS" : "EXTRA_PERIODS",
        message: `Combined ${combined.name} (${subjectName}) needs ${combined.periodsPerWeek} period(s), has ${actual}.`,
        subjectId: combined.subjectId,
      }));
    }
    const doubles = doubleCombined.get(combined.id) || 0;
    if (doubles !== combined.doublePeriods) {
      missing.push(issue({
        code: "DOUBLE_MISMATCH",
        message: `Combined ${combined.name} (${subjectName}) needs ${combined.doublePeriods} double period(s), has ${doubles}.`,
        subjectId: combined.subjectId,
      }));
    }
  }

  // Reject lessons that no requirement asked for.
  const requirementKeys = new Set(ctx.requirements.map((r) => `${r.classId}:${r.subjectId}`));
  for (const lesson of lessons) {
    if (!lesson.subjectId || lesson.unresolved) continue;
    for (const classId of lesson.classIds) {
      if (!requirementKeys.has(`${classId}:${lesson.subjectId}`) && !lesson.combinedClassId) {
        const className = ctx.names.classes[classId] || classId;
        const subjectName = ctx.names.subjects[lesson.subjectId] || lesson.subjectId;
        missing.push(issue({
          code: "UNEXPECTED_LESSON",
          message: `${className} ${subjectName} is scheduled but has no requirement.`,
          classId,
          subjectId: lesson.subjectId,
        }));
      }
    }
  }

  // Teacher workload and consecutive periods.
  for (const [teacherId, count] of teacherPeriods.entries()) {
    const limit = ctx.workloads[teacherId];
    if (limit && count > limit.maxPeriodsPerWeek) {
      workload.push(issue({
        code: "WORKLOAD",
        message: `${ctx.names.teachers[teacherId] || teacherId} has ${count} periods, limit is ${limit.maxPeriodsPerWeek}.`,
        teacherId,
      }));
    }
  }
  for (const [key, set] of teacherDaySlots.entries()) {
    const [teacherId, day] = key.split(":");
    const limit = ctx.workloads[teacherId];
    if (!limit) continue;
    const sorted = Array.from(set).sort((a, b) => a - b);
    let run = 0;
    let maxRun = 0;
    let previous = -99;
    for (const p of sorted) {
      run = p === previous + 1 ? run + 1 : 1;
      maxRun = Math.max(maxRun, run);
      previous = p;
    }
    if (maxRun > limit.maxConsecutivePeriods) {
      workload.push(issue({
        code: "CONSECUTIVE",
        message: `${ctx.names.teachers[teacherId] || teacherId} has ${maxRun} continuous periods on day ${Number(day) + 1}, limit is ${limit.maxConsecutivePeriods}.`,
        teacherId,
        dayIndex: Number(day),
      }));
    }
  }

  return {
    ok: conflicts.length === 0 && missing.length === 0 && workload.length === 0,
    issues: [...conflicts, ...missing, ...workload],
    conflicts,
    missing,
    workload,
  };
}

/** Precheck before generation. These are the blockers that no solver can fix. */
export function precheckTimetable(ctx: TimetableContext): ValidationIssue[] {
  const issues: ValidationIssue[] = [];
  const lessonSlotCount = ctx.periods.filter((p) => p.type === "LESSON").length;

  const classDemand = new Map<string, number>();
  const teacherDemand = new Map<string, number>();

  for (const req of ctx.requirements) {
    const className = ctx.names.classes[req.classId] || req.classId;
    const subjectName = ctx.names.subjects[req.subjectId] || req.subjectName;
    if (!req.teacherId) {
      issues.push({ code: "NO_TEACHER_ASSIGNED", message: `${className} ${subjectName} has no teacher assigned.`, classId: req.classId, subjectId: req.subjectId });
    }
    if (req.periodsPerWeek <= 0) {
      issues.push({ code: "BAD_PERIODS", message: `${className} ${subjectName} must have at least one period.`, classId: req.classId, subjectId: req.subjectId });
    }
    if (req.doublePeriods < 0 || req.periodsPerWeek < req.doublePeriods * 2) {
      issues.push({ code: "BAD_DOUBLES", message: `${className} ${subjectName} cannot fit ${req.doublePeriods} double period(s) in ${req.periodsPerWeek} period(s).`, classId: req.classId, subjectId: req.subjectId });
    }
    classDemand.set(req.classId, (classDemand.get(req.classId) || 0) + req.periodsPerWeek);
    if (req.teacherId) teacherDemand.set(req.teacherId, (teacherDemand.get(req.teacherId) || 0) + req.periodsPerWeek);
    if (req.requiredRoomType && !ctx.rooms.some((r) => r.isActive && r.type === req.requiredRoomType)) {
      issues.push({ code: "NO_ROOM", message: `${className} ${subjectName} needs a ${req.requiredRoomType} room, but none is active.`, classId: req.classId, subjectId: req.subjectId });
    }
  }

  for (const combined of ctx.combinedClasses) {
    const subjectName = ctx.names.subjects[combined.subjectId] || combined.subjectName;
    if (!combined.teacherId) {
      issues.push({ code: "NO_TEACHER_ASSIGNED", message: `Combined class ${combined.name} has no teacher.` });
    }
    if (combined.classIds.length < 2) {
      issues.push({ code: "COMBINED_ONE_CLASS", message: `Combined class ${combined.name} needs at least two classes.` });
    }
    if (combined.periodsPerWeek <= 0 || combined.periodsPerWeek < combined.doublePeriods * 2) {
      issues.push({ code: "BAD_DOUBLES", message: `Combined class ${combined.name} cannot fit its doubles in ${combined.periodsPerWeek} period(s).` });
    }
    for (const classId of combined.classIds) {
      classDemand.set(classId, (classDemand.get(classId) || 0) + combined.periodsPerWeek);
    }
    if (combined.teacherId) teacherDemand.set(combined.teacherId, (teacherDemand.get(combined.teacherId) || 0) + combined.periodsPerWeek);
    if (combined.requiredRoomType && !ctx.rooms.some((r) => r.isActive && r.type === combined.requiredRoomType)) {
      issues.push({ code: "NO_ROOM", message: `Combined class ${combined.name} needs a ${combined.requiredRoomType} room, but none is active.` });
    }
  }

  for (const [classId, demand] of classDemand.entries()) {
    if (demand > lessonSlotCount) {
      issues.push({
        code: "CLASS_OVER_CAPACITY",
        message: `${ctx.names.classes[classId] || classId} needs ${demand} periods but only ${lessonSlotCount} lesson slots are available.`,
        classId,
      });
    }
  }

  for (const [teacherId, demand] of teacherDemand.entries()) {
    const limit = ctx.workloads[teacherId];
    if (limit && demand > limit.maxPeriodsPerWeek) {
      issues.push({
        code: "TEACHER_OVER_LIMIT",
        message: `${ctx.names.teachers[teacherId] || teacherId} needs ${demand} periods but the workload limit is ${limit.maxPeriodsPerWeek}.`,
        teacherId,
      });
    }
    const blocked = ctx.availability.filter((a) => a.teacherId === teacherId && !a.available).length;
    const available = Math.max(0, lessonSlotCount - blocked);
    if (demand > available) {
      issues.push({
        code: "TEACHER_UNAVAILABLE",
        message: `${ctx.names.teachers[teacherId] || teacherId} needs ${demand} periods but is available for only ${available}.`,
        teacherId,
      });
    }
  }

  return issues;
}
