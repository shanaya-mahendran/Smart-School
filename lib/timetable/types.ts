export type PeriodType = "LESSON" | "BREAK" | "ASSEMBLY" | "BLOCKED";
export type RoomType = "CLASSROOM" | "LAB" | "COMPUTER" | "GROUND" | "OTHER";

export type PeriodDef = {
  dayIndex: number;
  periodIndex: number;
  startTime: string;
  endTime: string;
  type: PeriodType;
  label?: string | null;
};

export type LessonInput = {
  id?: string;
  subjectId: string | null;
  teacherId: string;
  roomId?: string | null;
  dayIndex: number;
  periodIndex: number;
  length: number;
  classIds: string[];
  combinedClassId?: string | null;
  preferredEarly?: boolean;
  requiredRoomType?: RoomType | null;
  rawSubjectName?: string | null;
  unresolved?: boolean;
};

export type RequirementInput = {
  id: string;
  classId: string;
  subjectId: string;
  subjectName: string;
  periodsPerWeek: number;
  doublePeriods: number;
  preferredEarly: boolean;
  requiredRoomType?: RoomType | null;
  teacherId?: string | null;
  combinedClassId?: string | null;
  label?: string;
};

export type CombinedInput = {
  id: string;
  name: string;
  subjectId: string;
  subjectName: string;
  teacherId: string;
  periodsPerWeek: number;
  doublePeriods: number;
  classIds: string[];
  requiredRoomType?: RoomType | null;
};

export type WorkloadLimit = {
  maxPeriodsPerWeek: number;
  maxConsecutivePeriods: number;
};

export type TimetableContext = {
  daysPerWeek: number;
  periodsPerDay: number;
  periods: PeriodDef[];
  requirements: RequirementInput[];
  combinedClasses: CombinedInput[];
  availability: Array<{ teacherId: string; dayIndex: number; periodIndex: number; available: boolean }>;
  workloads: Record<string, WorkloadLimit>;
  rooms: Array<{ id: string; name: string; type: RoomType; isActive: boolean }>;
  names: {
    classes: Record<string, string>;
    teachers: Record<string, string>;
    subjects: Record<string, string>;
    rooms: Record<string, string>;
  };
};

export type ValidationIssue = {
  code: string;
  message: string;
  lessonId?: string;
  classId?: string;
  teacherId?: string;
  subjectId?: string;
  dayIndex?: number;
  periodIndex?: number;
};

export type ValidationResult = {
  ok: boolean;
  issues: ValidationIssue[];
  conflicts: ValidationIssue[];
  missing: ValidationIssue[];
  workload: ValidationIssue[];
};

export function periodKey(dayIndex: number, periodIndex: number) {
  return `${dayIndex}:${periodIndex}`;
}

export function lessonSlots(lesson: { dayIndex: number; periodIndex: number; length: number }) {
  const slots: Array<{ dayIndex: number; periodIndex: number }> = [];
  for (let i = 0; i < Math.max(1, lesson.length); i++) {
    slots.push({ dayIndex: lesson.dayIndex, periodIndex: lesson.periodIndex + i });
  }
  return slots;
}
