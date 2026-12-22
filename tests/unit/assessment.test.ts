import { describe, expect, it } from "@jest/globals";
import {
  DEFAULT_WEIGHTS,
  LEVEL_PERCENT,
  RUBRIC_LEVELS,
  calculateModuleResult,
  findOutcomeSupportFlags,
  gradeFromPercentage,
  levelPercent,
  plainLanguageForGrade,
  type CalcEntry,
} from "@/lib/assessment";

function formative(level: number, status: CalcEntry["status"] = "SCORED"): CalcEntry {
  return {
    activityType: "FORMATIVE",
    status,
    level: status === "SCORED" ? level : null,
  };
}

function summative(score: number | null, maxScore: number | null = 100, status: CalcEntry["status"] = "SCORED"): CalcEntry {
  return {
    activityType: "SUMMATIVE",
    status,
    score: status === "SCORED" ? score : null,
    maxScore,
  };
}

describe("assessment rubric and grade scale", () => {
  it("defines four rubric levels with English, Sinhala and Tamil labels", () => {
    expect(RUBRIC_LEVELS).toHaveLength(4);
    expect(RUBRIC_LEVELS.map((l) => l.value)).toEqual([1, 2, 3, 4]);
    expect(RUBRIC_LEVELS.map((l) => l.label)).toEqual(["Beginning", "Developing", "Achieved", "Excellent"]);
    expect(RUBRIC_LEVELS.map((l) => l.labelSi)).toEqual(["ආරම්භක", "වර්ධනය වෙමින්", "සාක්ෂාත් කර ඇත", "විශිෂ්ට"]);
    expect(RUBRIC_LEVELS.map((l) => l.labelTa)).toEqual(["தொடக்கம்", "வளர்ச்சியில்", "அடைந்துள்ளார்", "சிறந்த"]);
    for (const level of RUBRIC_LEVELS) {
      expect(level.labelSi.length).toBeGreaterThan(0);
      expect(level.labelTa.length).toBeGreaterThan(0);
    }
  });

  it("maps rubric levels to fixed percentages 25/50/75/100", () => {
    expect(LEVEL_PERCENT).toEqual({ 1: 25, 2: 50, 3: 75, 4: 100 });
    expect(levelPercent(1)).toBe(25);
    expect(levelPercent(4)).toBe(100);
    expect(levelPercent(5)).toBeNull();
    expect(levelPercent(null)).toBeNull();
  });

  it.each([
    [100, "A+"],
    [90, "A+"],
    [89.99, "A"],
    [80, "A"],
    [79.9, "B"],
    [70, "B"],
    [69.9, "C"],
    [60, "C"],
    [59.9, "D"],
    [50, "D"],
    [49.9, "F"],
    [0, "F"],
    [-5, "F"],
  ])("gradeFromPercentage(%s) is %s", (percentage, expected) => {
    expect(gradeFromPercentage(percentage)).toBe(expected);
  });

  it("has default weights 70/30", () => {
    expect(DEFAULT_WEIGHTS).toEqual({ formativeWeight: 0.7, summativeWeight: 0.3 });
  });
});

describe("calculateModuleResult grade formula", () => {
  it("gives 71.6 for 68 formative and 80 summative at 70/30 weights", () => {
    const entries: CalcEntry[] = [];
    // 25 activities whose rubric percentages average 68:
    // 2x25 + 8x50 + 10x75 + 5x100 = 1700; 1700 / 25 = 68.
    for (let i = 0; i < 2; i++) entries.push(formative(1));
    for (let i = 0; i < 8; i++) entries.push(formative(2));
    for (let i = 0; i < 10; i++) entries.push(formative(3));
    for (let i = 0; i < 5; i++) entries.push(formative(4));
    entries.push(summative(80));

    const result = calculateModuleResult(entries, DEFAULT_WEIGHTS);
    expect(result.formativeAverage).toBe(68);
    expect(result.summativeScore).toBe(80);
    expect(result.finalScore).toBe(71.6);
    expect(result.finalGrade).toBe("B");
    expect(result.missingFormative).toBe(0);
    expect(result.missingSummative).toBe(0);
    expect(result.formativeCount).toBe(25);
    expect(result.summativeCount).toBe(1);
    expect(result.flagReasons).toEqual([]);
  });

  it("uses configurable weights", () => {
    const entries = [formative(3), summative(80)];
    expect(calculateModuleResult(entries, { formativeWeight: 0.6, summativeWeight: 0.4 }).finalScore).toBe(77);
    expect(calculateModuleResult(entries, { formativeWeight: 0.5, summativeWeight: 0.5 }).finalScore).toBe(77.5);
    expect(calculateModuleResult(entries, { formativeWeight: 1, summativeWeight: 0 }).finalScore).toBe(75);
    expect(calculateModuleResult(entries, { formativeWeight: 0, summativeWeight: 1 }).finalScore).toBe(80);
  });

  it("rounds the final score to one decimal place", () => {
    // 75 * 0.7 + 79.5 * 0.3 = 52.5 + 23.85 = 76.35 -> 76.4
    const res = calculateModuleResult([formative(3), summative(79.5)]);
    expect(res.finalScore).toBe(76.4);
    expect(res.finalGrade).toBe("B");

    // 25 * 0.7 + 40 * 0.3 = 17.5 + 12 = 29.5 -> 29.5
    const res2 = calculateModuleResult([formative(1), summative(40)]);
    expect(res2.finalScore).toBe(29.5);
    expect(res2.finalGrade).toBe("F");
  });

  it("normalises summative scores against maxScore and clamps to 0-100", () => {
    const half = calculateModuleResult([formative(3), summative(40, 50)]);
    expect(half.summativeScore).toBe(80);
    expect(half.finalScore).toBe(76.5);

    const over = calculateModuleResult([formative(4), summative(150, 100)]);
    expect(over.summativeScore).toBe(100);
    expect(over.finalScore).toBe(100);
    expect(over.finalGrade).toBe("A+");

    const negative = calculateModuleResult([formative(4), summative(-10, 100)]);
    expect(negative.summativeScore).toBe(0);
    expect(negative.finalScore).toBe(70);
    expect(negative.finalGrade).toBe("B");
  });

  it("averages multiple summative scores", () => {
    const res = calculateModuleResult([formative(3), summative(60), summative(80)]);
    expect(res.summativeScore).toBe(70);
    expect(res.formativeAverage).toBe(75);
    expect(res.finalScore).toBe(73.5);
  });

  it("treats missing work as pending, not zero", () => {
    const res = calculateModuleResult([
      { activityType: "FORMATIVE", status: "PENDING", level: null },
      { activityType: "SUMMATIVE", status: "PENDING", score: null, maxScore: 100 },
    ]);
    expect(res.formativeAverage).toBeNull();
    expect(res.summativeScore).toBeNull();
    expect(res.finalScore).toBeNull();
    expect(res.finalGrade).toBeNull();
    expect(res.missingFormative).toBe(1);
    expect(res.missingSummative).toBe(1);
    expect(res.flagReasons).toEqual([
      "1 formative activity(ies) have missing evidence.",
      "1 summative score(s) are missing.",
    ]);
  });

  it("returns a null result with no flags when there are no activities", () => {
    const res = calculateModuleResult([]);
    expect(res.finalScore).toBeNull();
    expect(res.finalGrade).toBeNull();
    expect(res.missingFormative).toBe(0);
    expect(res.missingSummative).toBe(0);
    expect(res.flagReasons).toEqual([]);
  });

  it("excludes PENDING entries from the average and flags them as missing", () => {
    const res = calculateModuleResult([
      formative(3),
      { activityType: "FORMATIVE", status: "PENDING", level: null },
      summative(80),
      { activityType: "SUMMATIVE", status: "PENDING", score: null, maxScore: 100 },
    ]);
    expect(res.formativeAverage).toBe(75);
    expect(res.summativeScore).toBe(80);
    expect(res.finalScore).toBe(76.5);
    expect(res.missingFormative).toBe(1);
    expect(res.missingSummative).toBe(1);
    expect(res.flagReasons).toContain("1 formative activity(ies) have missing evidence.");
    expect(res.flagReasons).toContain("1 summative score(s) are missing.");
  });

  it("removes EXCUSED work from the average and does not count it as missing", () => {
    const res = calculateModuleResult([
      { activityType: "FORMATIVE", status: "EXCUSED", level: null },
      formative(3),
      { activityType: "SUMMATIVE", status: "EXCUSED", score: null, maxScore: 100 },
      summative(80),
    ]);
    expect(res.formativeAverage).toBe(75);
    expect(res.summativeScore).toBe(80);
    expect(res.finalScore).toBe(76.5);
    expect(res.missingFormative).toBe(0);
    expect(res.missingSummative).toBe(0);
    expect(res.flagReasons).toEqual([]);
  });

  it("handles mixed PENDING and EXCUSED work", () => {
    const res = calculateModuleResult([
      formative(3),
      { activityType: "FORMATIVE", status: "PENDING", level: null },
      { activityType: "FORMATIVE", status: "EXCUSED", level: null },
      summative(80),
    ]);
    expect(res.formativeAverage).toBe(75);
    expect(res.missingFormative).toBe(1);
    expect(res.missingSummative).toBe(0);
    expect(res.finalScore).toBe(76.5);
    expect(res.flagReasons).toEqual(["1 formative activity(ies) have missing evidence."]);
  });

  it("computes provisional scores when one component is absent and flags it", () => {
    const onlyFormative = calculateModuleResult([formative(4), summative(null, 100, "PENDING")]);
    expect(onlyFormative.finalScore).toBe(100);
    expect(onlyFormative.finalGrade).toBe("A+");
    expect(onlyFormative.flagReasons).toContain("1 summative score(s) are missing.");
    expect(onlyFormative.flagReasons).toContain("Provisional: computed from formative evidence only.");

    const onlySummative = calculateModuleResult([
      { activityType: "FORMATIVE", status: "PENDING", level: null },
      summative(80),
    ]);
    expect(onlySummative.finalScore).toBe(80);
    expect(onlySummative.finalGrade).toBe("A");
    expect(onlySummative.flagReasons).toContain("1 formative activity(ies) have missing evidence.");
    expect(onlySummative.flagReasons).toContain("Provisional: computed from the summative score only.");

    const excusedFormative = calculateModuleResult([
      { activityType: "FORMATIVE", status: "EXCUSED", level: null },
      summative(80),
    ]);
    expect(excusedFormative.finalScore).toBe(80);
    expect(excusedFormative.flagReasons).toEqual(["Provisional: computed from the summative score only."]);
  });

  it("returns no average or missing flag when all entries are EXCUSED (current rule)", () => {
    const res = calculateModuleResult([
      { activityType: "FORMATIVE", status: "EXCUSED", level: null },
      { activityType: "SUMMATIVE", status: "EXCUSED", score: null, maxScore: 100 },
    ]);
    expect(res.formativeAverage).toBeNull();
    expect(res.summativeScore).toBeNull();
    expect(res.finalScore).toBeNull();
    expect(res.missingFormative).toBe(0);
    expect(res.missingSummative).toBe(0);
    expect(res.flagReasons).toEqual([]);
  });

  it("ignores an invalid rubric level and treats it as missing evidence", () => {
    const res = calculateModuleResult([formative(9), formative(3), summative(80)]);
    expect(res.formativeAverage).toBe(75);
    expect(res.missingFormative).toBe(1);
    expect(res.finalScore).toBe(76.5);
  });
});

describe("findOutcomeSupportFlags", () => {
  it("flags an outcome with beginning level on two or more activities", () => {
    const flags = findOutcomeSupportFlags([
      { outcomeId: "o1", outcomeCode: "LO1", levels: [1, 1] },
      { outcomeId: "o2", outcomeCode: "LO2", levels: [1, 1, 1] },
      { outcomeId: "o3", outcomeCode: "LO3", levels: [1, 2] },
      { outcomeId: "o4", outcomeCode: "LO4", levels: [1] },
      { outcomeId: "o5", outcomeCode: "LO5", levels: [] },
    ]);
    expect(flags).toHaveLength(2);
    expect(flags[0]).toMatchObject({ outcomeId: "o1", outcomeCode: "LO1", levelCount: 2 });
    expect(flags[0].message).toBe("Outcome LO1: beginning level on 2 activities. Offer support and check again.");
    expect(flags[1]).toMatchObject({ outcomeId: "o2", outcomeCode: "LO2", levelCount: 3 });
    expect(flags[1].message).toContain("3 activities");
  });

  it("does not flag mixed levels, a single beginning level, or no evidence", () => {
    expect(
      findOutcomeSupportFlags([
        { outcomeId: "o1", outcomeCode: "LO1", levels: [1, 2] },
        { outcomeId: "o2", outcomeCode: "LO2", levels: [2, 1] },
        { outcomeId: "o3", outcomeCode: "LO3", levels: [1] },
        { outcomeId: "o4", outcomeCode: "LO4", levels: [] },
        { outcomeId: "o5", outcomeCode: "LO5", levels: [2, 2] },
      ])
    ).toEqual([]);
  });
});

describe("plainLanguageForGrade", () => {
  it("returns plain language for each grade and unknown grades", () => {
    expect(plainLanguageForGrade("A+")).toBe("Working very well in this module.");
    expect(plainLanguageForGrade("A")).toBe("Working very well in this module.");
    expect(plainLanguageForGrade("B")).toBe("Good progress in this module.");
    expect(plainLanguageForGrade("C")).toBe("Making steady progress. More practice will help.");
    expect(plainLanguageForGrade("D")).toBe("Needs more practice with this module.");
    expect(plainLanguageForGrade("F")).toBe("Needs support now. Please talk with the class teacher.");
    expect(plainLanguageForGrade(null)).toBe("No released result yet.");
    expect(plainLanguageForGrade(undefined)).toBe("No released result yet.");
  });
});
