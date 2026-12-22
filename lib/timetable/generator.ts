import { precheckTimetable, validateTimetable } from "./rules";
import {
  lessonSlots,
  periodKey,
  type LessonInput,
  type TimetableContext,
  type ValidationIssue,
} from "./types";

type Block = {
  blockId: string;
  requirementId: string;
  label: string;
  subjectId: string;
  teacherId: string;
  roomId: string | null;
  requiredRoomType: TimetableContext["rooms"][number]["type"] | null;
  classIds: string[];
  combinedClassId: string | null;
  length: number;
  preferredEarly: boolean;
};

export type GenerationResult =
  | { ok: true; lessons: LessonInput[]; issues: []; message: string }
  | { ok: false; lessons: []; issues: ValidationIssue[]; message: string; timedOut: boolean };

function teacherAvailable(ctx: TimetableContext, teacherId: string, day: number, period: number) {
  return ctx.availability.find((a) => a.teacherId === teacherId && a.dayIndex === day && a.periodIndex === period)?.available !== false;
}

function pickRoom(ctx: TimetableContext, required: Block["requiredRoomType"]) {
  if (!required) return null;
  return ctx.rooms.find((r) => r.isActive && r.type === required)?.id || null;
}

function makeBlocks(ctx: TimetableContext): { blocks: Block[]; issues: ValidationIssue[] } {
  const blocks: Block[] = [];
  const issues: ValidationIssue[] = [];

  for (const req of ctx.requirements) {
    const subjectName = ctx.names.subjects[req.subjectId] || req.subjectName;
    const className = ctx.names.classes[req.classId] || req.classId;
    if (!req.teacherId) {
      issues.push({ code: "NO_TEACHER_ASSIGNED", message: `${className} ${subjectName} has no teacher assigned.` });
      continue;
    }
    if (req.periodsPerWeek < req.doublePeriods * 2 || req.doublePeriods < 0) {
      issues.push({ code: "BAD_DOUBLES", message: `${className} ${subjectName} cannot fit its doubles.` });
      continue;
    }
    const roomId = pickRoom(ctx, req.requiredRoomType || null);
    if (req.requiredRoomType && !roomId) {
      issues.push({ code: "NO_ROOM", message: `${className} ${subjectName} needs a ${req.requiredRoomType} room, but none is active.` });
      continue;
    }
    for (let i = 0; i < req.doublePeriods; i++) {
      blocks.push({
        blockId: `${req.id}:double:${i}`,
        requirementId: req.id,
        label: `${className} ${subjectName} double`,
        subjectId: req.subjectId,
        teacherId: req.teacherId,
        roomId,
        requiredRoomType: req.requiredRoomType || null,
        classIds: [req.classId],
        combinedClassId: null,
        length: 2,
        preferredEarly: req.preferredEarly,
      });
    }
    const singles = req.periodsPerWeek - req.doublePeriods * 2;
    for (let i = 0; i < singles; i++) {
      blocks.push({
        blockId: `${req.id}:single:${i}`,
        requirementId: req.id,
        label: `${className} ${subjectName}`,
        subjectId: req.subjectId,
        teacherId: req.teacherId,
        roomId,
        requiredRoomType: req.requiredRoomType || null,
        classIds: [req.classId],
        combinedClassId: null,
        length: 1,
        preferredEarly: req.preferredEarly,
      });
    }
  }

  for (const combined of ctx.combinedClasses) {
    const subjectName = ctx.names.subjects[combined.subjectId] || combined.subjectName;
    if (!combined.teacherId) {
      issues.push({ code: "NO_TEACHER_ASSIGNED", message: `Combined class ${combined.name} has no teacher.` });
      continue;
    }
    if (combined.classIds.length < 2) {
      issues.push({ code: "COMBINED_ONE_CLASS", message: `Combined class ${combined.name} needs at least two classes.` });
      continue;
    }
    if (combined.periodsPerWeek < combined.doublePeriods * 2 || combined.doublePeriods < 0) {
      issues.push({ code: "BAD_DOUBLES", message: `Combined class ${combined.name} cannot fit its doubles.` });
      continue;
    }
    const roomId = pickRoom(ctx, combined.requiredRoomType || null);
    if (combined.requiredRoomType && !roomId) {
      issues.push({ code: "NO_ROOM", message: `Combined class ${combined.name} needs a ${combined.requiredRoomType} room, but none is active.` });
      continue;
    }
    for (let i = 0; i < combined.doublePeriods; i++) {
      blocks.push({
        blockId: `${combined.id}:double:${i}`,
        requirementId: combined.id,
        label: `Combined ${combined.name} ${subjectName} double`,
        subjectId: combined.subjectId,
        teacherId: combined.teacherId,
        roomId,
        requiredRoomType: combined.requiredRoomType || null,
        classIds: combined.classIds,
        combinedClassId: combined.id,
        length: 2,
        preferredEarly: false,
      });
    }
    const singles = combined.periodsPerWeek - combined.doublePeriods * 2;
    for (let i = 0; i < singles; i++) {
      blocks.push({
        blockId: `${combined.id}:single:${i}`,
        requirementId: combined.id,
        label: `Combined ${combined.name} ${subjectName}`,
        subjectId: combined.subjectId,
        teacherId: combined.teacherId,
        roomId,
        requiredRoomType: combined.requiredRoomType || null,
        classIds: combined.classIds,
        combinedClassId: combined.id,
        length: 1,
        preferredEarly: false,
      });
    }
  }

  return { blocks, issues };
}

function sortBlocks(blocks: Block[]) {
  return [...blocks].sort((a, b) => {
    if (b.length !== a.length) return b.length - a.length;
    if (a.preferredEarly !== b.preferredEarly) return a.preferredEarly ? -1 : 1;
    if (!!a.requiredRoomType !== !!b.requiredRoomType) return a.requiredRoomType ? -1 : 1;
    if (b.classIds.length !== a.classIds.length) return b.classIds.length - a.classIds.length;
    return a.blockId.localeCompare(b.blockId);
  });
}

function startSlots(ctx: TimetableContext, length: number) {
  const slots: Array<{ dayIndex: number; periodIndex: number }> = [];
  for (let day = 0; day < ctx.daysPerWeek; day++) {
    for (let p = 0; p < ctx.periodsPerDay; p++) {
      if (length === 2 && p + 1 >= ctx.periodsPerDay) continue;
      slots.push({ dayIndex: day, periodIndex: p });
    }
  }
  return slots;
}

/** Generates a complete timetable. It never publishes a partial result. */
export function generateTimetable(ctx: TimetableContext, timeLimitMs = 5000): GenerationResult {
  const preIssues = precheckTimetable(ctx);
  if (preIssues.length > 0) {
    return {
      ok: false,
      lessons: [],
      issues: preIssues,
      message: `Cannot generate: ${preIssues.map((i) => i.message).join(" ")}`,
      timedOut: false,
    };
  }

  const built = makeBlocks(ctx);
  if (built.issues.length > 0) {
    return {
      ok: false,
      lessons: [],
      issues: built.issues,
      message: `Cannot generate: ${built.issues.map((i) => i.message).join(" ")}`,
      timedOut: false,
    };
  }

  const periods = new Map(ctx.periods.map((p) => [periodKey(p.dayIndex, p.periodIndex), p]));
  const blocks = sortBlocks(built.blocks);
  const classBusy = new Map<string, string>();
  const teacherBusy = new Map<string, string>();
  const roomBusy = new Map<string, string>();
  const subjectClassDay = new Map<string, number>();
  const teacherSlots = new Map<string, Set<number>>();
  const placed: LessonInput[] = [];
  const deadline = Date.now() + Math.max(50, timeLimitMs);
  let timedOut = false;
  let lastBlockThatFailed: Block | null = null;

  const fitsPeriodTypes = (day: number, period: number, length: number) => {
    for (let i = 0; i < length; i++) {
      const def = periods.get(periodKey(day, period + i));
      if (!def || def.type !== "LESSON") return false;
    }
    return true;
  };

  const fits = (block: Block, day: number, period: number) => {
    if (day < 0 || day >= ctx.daysPerWeek || period < 0 || period >= ctx.periodsPerDay) return false;
    if (!fitsPeriodTypes(day, period, block.length)) return false;
    for (let i = 0; i < block.length; i++) {
      const p = period + i;
      if (!teacherAvailable(ctx, block.teacherId, day, p)) return false;
      if (teacherBusy.has(`${block.teacherId}:${day}:${p}`)) return false;
      if (block.roomId && roomBusy.has(`${block.roomId}:${day}:${p}`)) return false;
      for (const classId of block.classIds) {
        if (classBusy.has(`${classId}:${day}:${p}`)) return false;
      }
    }
    // Keep long unbroken teacher runs within the workload limit.
    const limit = ctx.workloads[block.teacherId];
    if (limit) {
      const daySet = new Set(teacherSlots.get(`${block.teacherId}:${day}`) || []);
      for (let i = 0; i < block.length; i++) daySet.add(period + i);
      const sorted = Array.from(daySet).sort((a, b) => a - b);
      let run = 0;
      let maxRun = 0;
      let prev = -99;
      for (const p of sorted) {
        run = p === prev + 1 ? run + 1 : 1;
        maxRun = Math.max(maxRun, run);
        prev = p;
      }
      if (maxRun > limit.maxConsecutivePeriods) return false;
    }
    return true;
  };

  const candidateCost = (block: Block, day: number, period: number) => {
    let cost = block.preferredEarly ? period * 2 + day : day * 3 + period;
    let sameSubjectToday = 0;
    for (const classId of block.classIds) {
      sameSubjectToday += subjectClassDay.get(`${classId}:${block.subjectId}:${day}`) || 0;
    }
    cost += sameSubjectToday * 25;
    // Prefer a teacher's free period before and after a lesson run.
    if (teacherBusy.has(`${block.teacherId}:${day}:${period - 1}`)) cost += 2;
    if (teacherBusy.has(`${block.teacherId}:${day}:${period + block.length}`)) cost += 2;
    return cost;
  };

  const candidatesFor = (block: Block) => {
    return startSlots(ctx, block.length)
      .filter((s) => fits(block, s.dayIndex, s.periodIndex))
      .sort((a, b) => candidateCost(block, a.dayIndex, a.periodIndex) - candidateCost(block, b.dayIndex, b.periodIndex))
      .map((s) => ({ ...s, cost: candidateCost(block, s.dayIndex, s.periodIndex) }));
  };

  const place = (block: Block, day: number, period: number) => {
    const slots = lessonSlots({ dayIndex: day, periodIndex: period, length: block.length });
    for (const slot of slots) {
      for (const classId of block.classIds) classBusy.set(`${classId}:${slot.dayIndex}:${slot.periodIndex}`, block.blockId);
      teacherBusy.set(`${block.teacherId}:${slot.dayIndex}:${slot.periodIndex}`, block.blockId);
      if (block.roomId) roomBusy.set(`${block.roomId}:${slot.dayIndex}:${slot.periodIndex}`, block.blockId);
    }
    const key = `${block.teacherId}:${day}`;
    const set = teacherSlots.get(key) || new Set<number>();
    for (const slot of slots) set.add(slot.periodIndex);
    teacherSlots.set(key, set);
    for (const classId of block.classIds) {
      const sdKey = `${classId}:${block.subjectId}:${day}`;
      subjectClassDay.set(sdKey, (subjectClassDay.get(sdKey) || 0) + 1);
    }
    placed.push({
      subjectId: block.subjectId,
      teacherId: block.teacherId,
      roomId: block.roomId,
      dayIndex: day,
      periodIndex: period,
      length: block.length,
      classIds: block.classIds,
      combinedClassId: block.combinedClassId,
      requiredRoomType: block.requiredRoomType,
      preferredEarly: block.preferredEarly,
    });
  };

  const unplace = (block: Block, day: number, period: number) => {
    const slots = lessonSlots({ dayIndex: day, periodIndex: period, length: block.length });
    for (const slot of slots) {
      for (const classId of block.classIds) classBusy.delete(`${classId}:${slot.dayIndex}:${slot.periodIndex}`);
      teacherBusy.delete(`${block.teacherId}:${slot.dayIndex}:${slot.periodIndex}`);
      if (block.roomId) roomBusy.delete(`${block.roomId}:${slot.dayIndex}:${slot.periodIndex}`);
    }
    const key = `${block.teacherId}:${day}`;
    const set = teacherSlots.get(key);
    if (set) {
      for (const slot of slots) set.delete(slot.periodIndex);
      teacherSlots.set(key, set);
    }
    for (const classId of block.classIds) {
      const sdKey = `${classId}:${block.subjectId}:${day}`;
      subjectClassDay.set(sdKey, Math.max(0, (subjectClassDay.get(sdKey) || 1) - 1));
    }
    placed.pop();
  };

  const solve = (index: number): boolean => {
    if (Date.now() > deadline) {
      timedOut = true;
      return false;
    }
    if (index === blocks.length) return true;
    const block = blocks[index];
    const candidates = candidatesFor(block);
    if (candidates.length === 0) {
      lastBlockThatFailed = block;
      return false;
    }
    for (const candidate of candidates) {
      if (!fits(block, candidate.dayIndex, candidate.periodIndex)) continue;
      place(block, candidate.dayIndex, candidate.periodIndex);
      if (solve(index + 1)) return true;
      unplace(block, candidate.dayIndex, candidate.periodIndex);
      if (timedOut) return false;
    }
    lastBlockThatFailed = block;
    return false;
  };

  if (!solve(0)) {
    const blocker = lastBlockThatFailed as Block | null;
    const issueList: ValidationIssue[] = [];
    if (blocker) {
      issueList.push({
        code: timedOut ? "TIME_LIMIT" : "NO_PLACEMENT",
        message: `${timedOut ? "Time limit reached" : "No valid placement"} while placing ${blocker.label}. Blocking rules: periods must be lesson periods, teacher must be available, and class, teacher and room cannot clash.`,
        classId: blocker.classIds[0],
        teacherId: blocker.teacherId,
        subjectId: blocker.subjectId,
      });
    } else {
      issueList.push({ code: timedOut ? "TIME_LIMIT" : "NO_SOLUTION", message: `${timedOut ? "Time limit reached" : "No valid timetable found"}.` });
    }
    return {
      ok: false,
      lessons: [],
      issues: issueList,
      message: `No complete timetable found. ${issueList[0]?.message || "Check the constraints."}`,
      timedOut,
    };
  }

  const validation = validateTimetable(ctx, placed);
  if (!validation.ok) {
    return {
      ok: false,
      lessons: [],
      issues: validation.issues,
      message: `Generated draft failed validation: ${validation.issues.map((i) => i.message).join(" ")}`,
      timedOut: false,
    };
  }

  return {
    ok: true,
    lessons: placed,
    issues: [],
    message: `Generated a complete timetable with ${placed.length} lesson(s).`,
  };
}
