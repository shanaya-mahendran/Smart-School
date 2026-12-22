// Module-based assessment rules (Proposal section 9).
// Pure functions only, so the rules can be checked without a database.

export type ActivityType = "FORMATIVE" | "SUMMATIVE";
export type AssessmentStatus = "PENDING" | "SCORED" | "EXCUSED";

export interface AssessmentWeights {
  formativeWeight: number;
  summativeWeight: number;
}

export const DEFAULT_WEIGHTS: AssessmentWeights = {
  formativeWeight: 0.7,
  summativeWeight: 0.3,
};

// Four performance levels. Percentage values convert a level to a mark out of 100.
export const RUBRIC_LEVELS = [
  { value: 1, key: "BEGINNING", label: "Beginning", labelSi: "ආරම්භක", labelTa: "தொடக்கம்", percent: 25 },
  { value: 2, key: "DEVELOPING", label: "Developing", labelSi: "වර්ධනය වෙමින්", labelTa: "வளர்ச்சியில்", percent: 50 },
  { value: 3, key: "ACHIEVED", label: "Achieved", labelSi: "සාක්ෂාත් කර ඇත", labelTa: "அடைந்துள்ளார்", percent: 75 },
  { value: 4, key: "EXCELLENT", label: "Excellent", labelSi: "විශිෂ්ට", labelTa: "சிறந்த", percent: 100 },
] as const;

export const LEVEL_PERCENT: Record<number, number> = {
  1: 25,
  2: 50,
  3: 75,
  4: 100,
};

export function levelPercent(level: number | null | undefined): number | null {
  if (level == null) return null;
  return LEVEL_PERCENT[level] ?? null;
}

export function gradeFromPercentage(percentage: number): string {
  if (percentage >= 90) return "A+";
  if (percentage >= 80) return "A";
  if (percentage >= 70) return "B";
  if (percentage >= 60) return "C";
  if (percentage >= 50) return "D";
  return "F";
}

export interface CalcEntry {
  activityType: ActivityType;
  status: AssessmentStatus;
  level?: number | null;
  score?: number | null;
  maxScore?: number | null;
}

export interface ModuleCalculation {
  formativeAverage: number | null;
  summativeScore: number | null;
  finalScore: number | null;
  finalGrade: string | null;
  missingFormative: number;
  missingSummative: number;
  formativeCount: number;
  summativeCount: number;
  flagReasons: string[];
}

/**
 * Module grade = (formative average * formative weight) + (summative score * summative weight).
 * Missing work (no entry, or PENDING) is never treated as zero: it is excluded and flagged.
 * Excused work is removed from the average and is not counted as missing.
 */
export function calculateModuleResult(
  entries: CalcEntry[],
  weights: AssessmentWeights = DEFAULT_WEIGHTS
): ModuleCalculation {
  const flagReasons: string[] = [];
  const formativeEntries = entries.filter((e) => e.activityType === "FORMATIVE");
  const summativeEntries = entries.filter((e) => e.activityType === "SUMMATIVE");

  // --- Formative average (percent from rubric levels) ---
  const formativePercents: number[] = [];
  let missingFormative = 0;
  for (const e of formativeEntries) {
    if (e.status === "EXCUSED") continue;
    if (e.status === "SCORED" && e.level != null && LEVEL_PERCENT[e.level] != null) {
      formativePercents.push(LEVEL_PERCENT[e.level]);
    } else {
      missingFormative += 1;
    }
  }
  const formativeAverage =
    formativePercents.length > 0
      ? formativePercents.reduce((a, b) => a + b, 0) / formativePercents.length
      : null;

  // --- Summative score (normalised to 100) ---
  const summativePercents: number[] = [];
  let missingSummative = 0;
  for (const e of summativeEntries) {
    if (e.status === "EXCUSED") continue;
    if (e.status === "SCORED" && e.score != null && e.maxScore != null && e.maxScore > 0) {
      const pct = Math.max(0, Math.min(100, (e.score / e.maxScore) * 100));
      summativePercents.push(pct);
    } else {
      missingSummative += 1;
    }
  }
  const summativeScore =
    summativePercents.length > 0
      ? summativePercents.reduce((a, b) => a + b, 0) / summativePercents.length
      : null;

  if (missingFormative > 0) flagReasons.push(`${missingFormative} formative activity(ies) have missing evidence.`);
  if (missingSummative > 0) flagReasons.push(`${missingSummative} summative score(s) are missing.`);

  // --- Weighted final score ---
  let finalScore: number | null = null;
  if (formativeAverage != null && summativeScore != null) {
    finalScore = formativeAverage * weights.formativeWeight + summativeScore * weights.summativeWeight;
  } else if (formativeAverage != null) {
    finalScore = formativeAverage;
    flagReasons.push("Provisional: computed from formative evidence only.");
  } else if (summativeScore != null) {
    finalScore = summativeScore;
    flagReasons.push("Provisional: computed from the summative score only.");
  }

  if (finalScore != null) finalScore = Math.round(finalScore * 10) / 10;

  const round = (v: number | null) => (v == null ? null : Math.round(v * 10) / 10);

  return {
    formativeAverage: round(formativeAverage),
    summativeScore: round(summativeScore),
    finalScore,
    finalGrade: finalScore == null ? null : gradeFromPercentage(finalScore),
    missingFormative,
    missingSummative,
    formativeCount: formativePercents.length,
    summativeCount: summativePercents.length,
    flagReasons,
  };
}

export interface OutcomeLevelHistory {
  outcomeId: string;
  outcomeCode: string;
  levels: number[]; // scored levels only, one per activity linked to this outcome
}

export interface OutcomeSupportFlag {
  outcomeId: string;
  outcomeCode: string;
  levelCount: number;
  message: string;
}

/**
 * Early support rule (Proposal 9.4): flag an outcome when a student stays at the
 * beginning level (1) across two or more scored activities for that outcome.
 * These are prompts for teacher judgement, not labels.
 */
export function findOutcomeSupportFlags(history: OutcomeLevelHistory[]): OutcomeSupportFlag[] {
  const flags: OutcomeSupportFlag[] = [];
  for (const h of history) {
    if (h.levels.length >= 2 && h.levels.every((l) => l === 1)) {
      flags.push({
        outcomeId: h.outcomeId,
        outcomeCode: h.outcomeCode,
        levelCount: h.levels.length,
        message: `Outcome ${h.outcomeCode}: beginning level on ${h.levels.length} activities. Offer support and check again.`,
      });
    }
  }
  return flags;
}

export function plainLanguageForGrade(grade: string | null | undefined): string {
  switch (grade) {
    case "A+":
    case "A":
      return "Working very well in this module.";
    case "B":
      return "Good progress in this module.";
    case "C":
      return "Making steady progress. More practice will help.";
    case "D":
      return "Needs more practice with this module.";
    case "F":
      return "Needs support now. Please talk with the class teacher.";
    default:
      return "No released result yet.";
  }
}
