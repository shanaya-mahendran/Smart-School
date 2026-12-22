import { afterAll, afterEach, beforeEach, describe, expect, it } from "@jest/globals";
import {
  computeModuleResults,
  getAuditLogs,
  getModuleResultsForStaff,
  moderateModule,
  releaseModuleResults,
  saveEntries,
  submitModuleResults,
  updateAssessmentSettings,
} from "@/actions/assessment";
import { actAs, actAsNobody, cleanupClass, createClassFixture, createModuleFixture, prisma } from "../helpers/db";
import { signInAsRaw } from "../helpers/session";
import { IDS, NAMES } from "../helpers/fixtures";

describe("assessment calculation and workflow", () => {
  beforeEach(() => {
    actAsNobody();
  });

  afterEach(async () => {
    // Always restore weights after any test that changes them.
    await actAs("admin");
    await updateAssessmentSettings(0.7, 0.3);
  });

  afterAll(async () => {
    await prisma.$disconnect();
  });

  async function makeModuleWithTwoStudents(label: string) {
    const { cls, students } = await createClassFixture(label, ["Workflow Student One", "Workflow Student Two"]);
    const { mod, outcomes, activities } = await createModuleFixture({
      classId: cls.id,
      title: `Workflow Module ${label}`,
      outcomes: [
        { code: "LO1", description: "First test outcome" },
        { code: "LO2", description: "Second test outcome" },
      ],
      activities: [
        { title: "Formative A", type: "FORMATIVE", outcomeIndexes: [0] },
        { title: "Formative B", type: "FORMATIVE", outcomeIndexes: [0, 1] },
        { title: "Summative A", type: "SUMMATIVE", maxScore: 100 },
      ],
    });
    return { cls, students, mod, outcomes, activities };
  }

  it("computes grades, missing work, outcome flags and attendance flags from stored entries", async () => {
    const { cls, students, mod, activities } = await makeModuleWithTwoStudents("Compute");
    try {
      const [s1, s2] = students;
      const [f1, f2, s1Act] = activities;
      // Student 1: formative 4 and 3 -> 87.5; summative 80 -> 85.3 A. Attendance 4/5 present (80%) -> no attendance flag.
      await prisma.assessmentEntry.createMany({
        data: [
          { activityId: f1.id, studentId: s1.id, status: "SCORED", level: 4 },
          { activityId: f2.id, studentId: s1.id, status: "SCORED", level: 3 },
          { activityId: s1Act.id, studentId: s1.id, status: "SCORED", score: 80 },
          // Student 2: formative 1 and 1 -> 25; summative 40 -> 29.5 F; LO1 flagged twice. Attendance 1/2 present (50%) -> flagged.
          { activityId: f1.id, studentId: s2.id, status: "SCORED", level: 1 },
          { activityId: f2.id, studentId: s2.id, status: "SCORED", level: 1 },
          { activityId: s1Act.id, studentId: s2.id, status: "SCORED", score: 40 },
        ],
      });
      const dates = ["2026-11-02", "2026-11-03", "2026-11-04", "2026-11-05", "2026-11-06"];
      await prisma.attendance.createMany({
        data: [
          ...dates.map((d, i) => ({
            studentId: s1.id,
            date: new Date(`${d}T00:00:00.000Z`),
            status: i < 4 ? "PRESENT" : "ABSENT",
          })),
          { studentId: s2.id, date: new Date("2026-11-02T00:00:00.000Z"), status: "PRESENT" },
          { studentId: s2.id, date: new Date("2026-11-03T00:00:00.000Z"), status: "ABSENT" },
        ],
      });

      await actAs("teacherA");
      const res = await computeModuleResults(mod.id);
      expect(res.success).toBe(true);
      expect(res.message).toContain("Calculated provisional grades for 2 student(s)");

      const results = await prisma.moduleResult.findMany({ where: { moduleId: mod.id }, orderBy: { rawTotal: "desc" } });
      const r1 = results.find((r) => r.studentId === s1.id)!;
      const r2 = results.find((r) => r.studentId === s2.id)!;
      expect(r1).toMatchObject({
        status: "DRAFT",
        formativeAverage: 87.5,
        summativeScore: 80,
        rawTotal: 85.3,
        finalGrade: "A",
        flagged: false,
        missingCount: 0,
      });
      expect(r1.flagReason).toBeNull();
      expect(r2).toMatchObject({
        status: "DRAFT",
        formativeAverage: 25,
        summativeScore: 40,
        rawTotal: 29.5,
        finalGrade: "F",
        flagged: true,
        missingCount: 0,
      });
      expect(r2.flagReason).toContain("Outcome LO1: beginning level on 2 activities");
      expect(r2.flagReason).toContain("Attendance is 50% and affects the evidence available.");

      const audit = await prisma.auditLog.findFirst({ where: { action: "CALCULATE_RESULTS", entityId: mod.id } });
      expect(audit).toMatchObject({ actorId: IDS.userTeacherA, actorName: NAMES.teacherA });
    } finally {
      await cleanupClass(cls.id);
    }
  });

  it("handles pending and excused work in the database calculation", async () => {
    const { cls, students, mod, activities } = await makeModuleWithTwoStudents("PendingExcused");
    try {
      const [s1] = students;
      const [f1, f2, sum] = activities;
      await prisma.assessmentEntry.createMany({
        data: [
          // f1 excused, f2 level 3 (75), sum pending -> final from formative only = 75, flagged provisional
          { activityId: f1.id, studentId: s1.id, status: "EXCUSED" },
          { activityId: f2.id, studentId: s1.id, status: "SCORED", level: 3 },
        ],
      });
      await actAs("teacherA");
      await computeModuleResults(mod.id);
      const results = await prisma.moduleResult.findMany({ where: { moduleId: mod.id } });
      const r = results.find((x) => x.studentId === s1.id)!;
      expect(r.formativeAverage).toBe(75);
      expect(r.summativeScore).toBeNull();
      expect(r.rawTotal).toBe(75);
      expect(r.finalGrade).toBe("B");
      expect(r.missingCount).toBe(1);
      expect(r.flagged).toBe(true);
      expect(r.flagReason).toContain("1 summative score(s) are missing.");
      expect(r.flagReason).toContain("Provisional: computed from formative evidence only.");
    } finally {
      await cleanupClass(cls.id);
    }
  });

  it("uses saved configurable weights when calculating results", async () => {
    const { cls, students, mod, activities } = await makeModuleWithTwoStudents("Weights");
    try {
      const [s1] = students;
      const [f1, f2, sum] = activities;
      await prisma.assessmentEntry.createMany({
        data: [
          { activityId: f1.id, studentId: s1.id, status: "SCORED", level: 3 },
          { activityId: f2.id, studentId: s1.id, status: "SCORED", level: 3 },
          { activityId: sum.id, studentId: s1.id, status: "SCORED", score: 80 },
        ],
      });
      await actAs("admin");
      expect((await updateAssessmentSettings(0.6, 0.4)).success).toBe(true);
      await computeModuleResults(mod.id);
      const r = await prisma.moduleResult.findUnique({
        where: { moduleId_studentId: { moduleId: mod.id, studentId: s1.id } },
      });
      expect(r?.formativeAverage).toBe(75);
      expect(r?.summativeScore).toBe(80);
      expect(r?.rawTotal).toBe(77);
      expect(r?.finalGrade).toBe("B");
    } finally {
      await cleanupClass(cls.id);
    }
  });

  it("keeps 0/100 weights after they are accepted by updateAssessmentSettings", async () => {
    // Real bug: update accepts 0 and 1, but readWeights ignores 0 and falls back to 0.7/0.3.
    await actAs("admin");
    const upd = await updateAssessmentSettings(0, 1);
    expect(upd.success).toBe(true);
    const { getAssessmentSettings } = await import("@/actions/assessment");
    const settings = await getAssessmentSettings();
    expect(settings.data).toMatchObject({ formativeWeight: 0, summativeWeight: 1 });
  });

  it("runs submit, moderate, return, resubmit, approve and release with audit logs", async () => {
    const { cls, students, mod, activities } = await makeModuleWithTwoStudents("Workflow");
    try {
      const [s1, s2] = students;
      const [f1, f2, sum] = activities;
      await prisma.assessmentEntry.createMany({
        data: [
          { activityId: f1.id, studentId: s1.id, status: "SCORED", level: 4 },
          { activityId: f2.id, studentId: s1.id, status: "SCORED", level: 3 },
          { activityId: sum.id, studentId: s1.id, status: "SCORED", score: 80 },
          { activityId: f1.id, studentId: s2.id, status: "SCORED", level: 3 },
          { activityId: f2.id, studentId: s2.id, status: "SCORED", level: 3 },
          { activityId: sum.id, studentId: s2.id, status: "SCORED", score: 70 },
        ],
      });

      await actAs("teacherA");
      expect((await submitModuleResults(mod.id)).success).toBe(false);
      expect((await computeModuleResults(mod.id)).success).toBe(true);

      const computed = await getModuleResultsForStaff(mod.id);
      expect(computed.success).toBe(true);
      expect((computed.data as any).statusCounts).toMatchObject({ DRAFT: 2 });

      const submitted = await submitModuleResults(mod.id);
      expect(submitted).toMatchObject({ success: true, message: "Submitted for moderation." });
      let statuses = await prisma.moduleResult.findMany({ where: { moduleId: mod.id } });
      expect(statuses.every((r) => r.status === "SUBMITTED" && r.submittedAt != null)).toBe(true);

      // Teacher cannot moderate or release
      expect((await moderateModule(mod.id, "APPROVE")).success).toBe(false);
      expect((await releaseModuleResults(mod.id)).success).toBe(false);

      await actAs("admin");
      // Release is blocked before moderation
      const earlyRelease = await releaseModuleResults(mod.id);
      expect(earlyRelease.success).toBe(false);
      expect(earlyRelease.error).toMatch(/Moderate and approve/);

      // Return requires a note
      const noNote = await moderateModule(mod.id, "RETURN", "   ");
      expect(noNote.success).toBe(false);
      const returned = await moderateModule(mod.id, "RETURN", "Please check valid fraction marking.");
      expect(returned).toMatchObject({ success: true, message: "Module returned for correction." });
      statuses = await prisma.moduleResult.findMany({ where: { moduleId: mod.id } });
      expect(statuses.every((r) => r.status === "RETURNED" && r.moderationNote === "Please check valid fraction marking.")).toBe(
        true
      );

      await actAs("teacherA");
      expect((await submitModuleResults(mod.id)).success).toBe(true);
      await actAs("admin");
      const approved = await moderateModule(mod.id, "APPROVE", "Checked and approved.");
      expect(approved).toMatchObject({ success: true, message: "Module approved." });
      statuses = await prisma.moduleResult.findMany({ where: { moduleId: mod.id } });
      expect(statuses.every((r) => r.status === "MODERATED" && r.moderatedById === IDS.userAdmin && r.moderatedAt != null)).toBe(
        true
      );

      // Release is blocked if one result is not moderated
      const [first] = statuses;
      await prisma.moduleResult.update({ where: { id: first.id }, data: { status: "SUBMITTED" } });
      const partialRelease = await releaseModuleResults(mod.id);
      expect(partialRelease.success).toBe(false);
      expect(partialRelease.error).toMatch(/Every student result must be moderated/);
      await prisma.moduleResult.update({ where: { id: first.id }, data: { status: "MODERATED" } });

      const released = await releaseModuleResults(mod.id);
      expect(released).toMatchObject({ success: true, message: "Results released to students and parents." });
      statuses = await prisma.moduleResult.findMany({ where: { moduleId: mod.id } });
      expect(statuses.every((r) => r.status === "RELEASED" && r.releasedAt != null)).toBe(true);

      // After release: submit, moderate and release again are rejected
      await actAs("teacherA");
      expect((await submitModuleResults(mod.id)).error).toMatch(/already released/);
      await actAs("admin");
      expect((await moderateModule(mod.id, "APPROVE")).error).toMatch(/already released/);
      expect((await releaseModuleResults(mod.id)).error).toMatch(/Moderate and approve/);

      // Audit log has the full sequence
      const logs = await prisma.auditLog.findMany({ where: { entityId: mod.id }, orderBy: { createdAt: "asc" } });
      const actions = logs.map((l) => l.action);
      expect(actions).toEqual(
        expect.arrayContaining([
          "CALCULATE_RESULTS",
          "SUBMIT_RESULTS",
          "MODERATE_RETURN",
          "MODERATE_APPROVE",
          "RELEASE_RESULTS",
        ])
      );
      const returnLog = logs.find((l) => l.action === "MODERATE_RETURN");
      expect(returnLog?.reason).toBe("Please check valid fraction marking.");
      const approveLog = logs.find((l) => l.action === "MODERATE_APPROVE");
      expect(approveLog?.reason).toBe("Checked and approved.");
    } finally {
      await cleanupClass(cls.id);
    }
  });

  it("requires a reason for changes after submission, logs it, and returns changed results to DRAFT", async () => {
    const { cls, students, mod, activities } = await makeModuleWithTwoStudents("Reason");
    try {
      const [s1, s2] = students;
      const [f1, f2, sum] = activities;
      await prisma.assessmentEntry.createMany({
        data: [
          { activityId: f1.id, studentId: s1.id, status: "SCORED", level: 4 },
          { activityId: f2.id, studentId: s1.id, status: "SCORED", level: 3 },
          { activityId: sum.id, studentId: s1.id, status: "SCORED", score: 80 },
          { activityId: f1.id, studentId: s2.id, status: "SCORED", level: 3 },
          { activityId: f2.id, studentId: s2.id, status: "SCORED", level: 3 },
          { activityId: sum.id, studentId: s2.id, status: "SCORED", score: 70 },
        ],
      });
      await actAs("teacherA");
      await computeModuleResults(mod.id);
      await submitModuleResults(mod.id);
      await actAs("admin");
      await moderateModule(mod.id, "APPROVE");
      await releaseModuleResults(mod.id);

      await actAs("teacherA");
      const withoutReason = await saveEntries(f1.id, [
        { studentId: s1.id, status: "SCORED", level: 2, comment: "Changed after release" },
      ]);
      expect(withoutReason.success).toBe(false);
      expect(withoutReason.error).toMatch(/reason/i);

      const entryBefore = await prisma.assessmentEntry.findUnique({
        where: { activityId_studentId: { activityId: f1.id, studentId: s1.id } },
      });
      expect(entryBefore?.level).toBe(4);

      const reason = "Correction after moderation review";
      const withReason = await saveEntries(
        f1.id,
        [{ studentId: s1.id, status: "SCORED", level: 2, comment: "Changed after release" }],
        reason
      );
      expect(withReason.success).toBe(true);
      expect(withReason.saved).toBe(1);

      const entryAfter = await prisma.assessmentEntry.findUnique({
        where: { activityId_studentId: { activityId: f1.id, studentId: s1.id } },
      });
      expect(entryAfter?.level).toBe(2);

      const r1 = await prisma.moduleResult.findUnique({
        where: { moduleId_studentId: { moduleId: mod.id, studentId: s1.id } },
      });
      const r2 = await prisma.moduleResult.findUnique({
        where: { moduleId_studentId: { moduleId: mod.id, studentId: s2.id } },
      });
      expect(r1).toMatchObject({
        status: "DRAFT",
        submittedAt: null,
        moderatedById: null,
        moderatedAt: null,
        moderationNote: null,
        releasedAt: null,
      });
      // Only the changed student's result was reset.
      expect(r2?.status).toBe("RELEASED");

      const entryLog = await prisma.auditLog.findFirst({
        where: { action: "ENTRY_CHANGED", entityId: `${f1.id}:${s1.id}` },
      });
      expect(entryLog?.reason).toBe(reason);
      expect((entryLog?.meta as any)?.old).toMatchObject({ level: 4 });
      expect((entryLog?.meta as any)?.new).toMatchObject({ level: 2 });

      const reasonLog = await prisma.auditLog.findFirst({
        where: { action: "ENTRY_CHANGE_WITH_REASON", entityId: f1.id },
      });
      expect(reasonLog?.reason).toBe(reason);
      expect((reasonLog?.meta as any)?.studentIds).toContain(s1.id);

      // The changed student no longer sees a released result; the unchanged student still sees theirs.
      const { getMyModuleProgress } = await import("@/actions/assessment");
      await signInAsRaw({ id: s1.userId, name: s1.user.name, email: s1.user.email, role: "STUDENT" });
      const stu1 = await getMyModuleProgress();
      expect(stu1.success).toBe(true);
      expect((stu1.data as any[]).map((r) => r.id)).not.toContain(r1?.id);
      await signInAsRaw({ id: s2.userId, name: s2.user.name, email: s2.user.email, role: "STUDENT" });
      const stu2 = await getMyModuleProgress();
      expect((stu2.data as any[]).map((r) => r.id)).toContain(r2?.id);
    } finally {
      await cleanupClass(cls.id);
    }
  });

  it("returns success when APPROVE is called on DRAFT results (false moderation success bug)", async () => {
    // Expected: approval must fail when no result is SUBMITTED. Current code returns success.
    const { cls, students, mod, activities } = await makeModuleWithTwoStudents("DraftApprove");
    try {
      const [s1] = students;
      const [f1, f2, sum] = activities;
      await prisma.assessmentEntry.createMany({
        data: [
          { activityId: f1.id, studentId: s1.id, status: "SCORED", level: 3 },
          { activityId: f2.id, studentId: s1.id, status: "SCORED", level: 3 },
          { activityId: sum.id, studentId: s1.id, status: "SCORED", score: 70 },
        ],
      });
      await actAs("teacherA");
      await computeModuleResults(mod.id);
      await actAs("admin");
      const res = await moderateModule(mod.id, "APPROVE");
      expect(res.success).toBe(false);
    } finally {
      await cleanupClass(cls.id);
    }
  });

  it("keeps RELEASED status when recomputing after release (verify report claim H6)", async () => {
    const { cls, students, mod, activities } = await makeModuleWithTwoStudents("RecomputeReleased");
    try {
      const [s1] = students;
      const [f1, f2, sum] = activities;
      await prisma.assessmentEntry.createMany({
        data: [
          { activityId: f1.id, studentId: s1.id, status: "SCORED", level: 4 },
          { activityId: f2.id, studentId: s1.id, status: "SCORED", level: 3 },
          { activityId: sum.id, studentId: s1.id, status: "SCORED", score: 80 },
        ],
      });
      await actAs("teacherA");
      await computeModuleResults(mod.id);
      await submitModuleResults(mod.id);
      await actAs("admin");
      await moderateModule(mod.id, "APPROVE");
      await releaseModuleResults(mod.id);

      await actAs("teacherA");
      const res = await computeModuleResults(mod.id);
      expect(res.success).toBe(true);
      const r = await prisma.moduleResult.findUnique({
        where: { moduleId_studentId: { moduleId: mod.id, studentId: s1.id } },
      });
      // The report claimed recalculation resets RELEASED to DRAFT. The code now keeps RELEASED/MODERATED.
      expect(r?.status).toBe("RELEASED");
    } finally {
      await cleanupClass(cls.id);
    }
  });

  it("requires an admin session for audit logs", async () => {
    await actAs("teacherA");
    expect((await getAuditLogs(10)).success).toBe(false);
    await actAs("admin");
    const logs = await getAuditLogs(10);
    expect(logs.success).toBe(true);
    expect(Array.isArray(logs.data)).toBe(true);
  });
});
