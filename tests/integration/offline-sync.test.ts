import { afterAll, beforeEach, describe, expect, it } from "@jest/globals";
import {
  computeModuleResults,
  getOpenConflicts,
  resolveConflict,
  saveEntries,
  submitModuleResults,
  syncOfflineEntries,
} from "@/actions/assessment";
import { actAs, actAsNobody, cleanupClass, createClassFixture, createModuleFixture, prisma, uniqueSuffix } from "../helpers/db";
import { IDS } from "../helpers/fixtures";

describe("offline scoring sync, idempotency and conflicts", () => {
  beforeEach(() => {
    actAsNobody();
  });

  afterAll(async () => {
    await prisma.$disconnect();
  });

  async function setup(label: string) {
    const { cls, students } = await createClassFixture(label, ["Offline Student One", "Offline Student Two"], { classTeacherId: null });
    const { mod, activities, subjectId } = await createModuleFixture({
      classId: cls.id,
      title: `Offline Module ${label}`,
      outcomes: [{ code: "LO1", description: "Offline test outcome" }],
      activities: [
        { title: "Formative Offline", type: "FORMATIVE", outcomeIndexes: [0] },
        { title: "Summative Offline", type: "SUMMATIVE", maxScore: 100 },
      ],
    });
    const subject = await prisma.subject.findUnique({ where: { id: subjectId } });
    await prisma.timetable.create({
      data: {
        classId: cls.id,
        dayOfWeek: "MONDAY",
        startTime: "08:00",
        endTime: "09:00",
        subjectName: subject!.name,
        teacherId: IDS.staffTeacherA,
      },
    });
    return { cls, students, mod, activities };
  }

  it("syncs an offline entry once and skips duplicates with the same clientId", async () => {
    const { cls, students, activities } = await setup("Idempotent");
    try {
      const [s1] = students;
      const [form] = activities;
      const clientId = `client-${uniqueSuffix()}`;
      const item = {
        clientId,
        activityId: form.id,
        studentId: s1.id,
        status: "SCORED" as const,
        level: 3,
        comment: "Saved offline once",
      };

      await actAs("teacherA");
      const first = await syncOfflineEntries([item]);
      expect(first).toMatchObject({ success: true, synced: 1, conflicts: [], skipped: 0 });

      const second = await syncOfflineEntries([item]);
      expect(second).toMatchObject({ success: true, synced: 0, conflicts: [], skipped: 1 });

      const entries = await prisma.assessmentEntry.findMany({ where: { activityId: form.id, studentId: s1.id } });
      expect(entries).toHaveLength(1);
      expect(entries[0]).toMatchObject({
        status: "SCORED",
        level: 3,
        comment: "Saved offline once",
        clientId,
        updatedById: IDS.userTeacherA,
      });
      // A third call with the same clientId does not create another row.
      const third = await syncOfflineEntries([{ ...item, level: 4 }]);
      expect(third).toMatchObject({ success: true, synced: 0, skipped: 1 });
      const afterThird = await prisma.assessmentEntry.findMany({ where: { activityId: form.id, studentId: s1.id } });
      expect(afterThird).toHaveLength(1);
      expect(afterThird[0].level).toBe(3);
    } finally {
      await cleanupClass(cls.id);
    }
  });

  it("handles multiple offline items and logs changes to existing entries", async () => {
    const { cls, students, activities } = await setup("BatchSync");
    try {
      const [s1, s2] = students;
      const [form, sum] = activities;
      await actAs("teacherA");
      // Existing entry that will be changed by sync.
      await saveEntries(form.id, [{ studentId: s1.id, status: "SCORED", level: 2 }]);
      const existing = await prisma.assessmentEntry.findUnique({
        where: { activityId_studentId: { activityId: form.id, studentId: s1.id } },
      });

      const res = await syncOfflineEntries([
        {
          clientId: `batch-a-${uniqueSuffix()}`,
          activityId: form.id,
          studentId: s1.id,
          status: "SCORED",
          level: 4,
          comment: "Changed from offline",
          knownUpdatedAt: existing!.updatedAt.toISOString(),
        },
        {
          clientId: `batch-b-${uniqueSuffix()}`,
          activityId: sum.id,
          studentId: s2.id,
          status: "SCORED",
          score: 47,
        },
      ]);
      expect(res).toMatchObject({ success: true, synced: 2, conflicts: [], skipped: 0 });

      const e1 = await prisma.assessmentEntry.findUnique({
        where: { activityId_studentId: { activityId: form.id, studentId: s1.id } },
      });
      const e2 = await prisma.assessmentEntry.findUnique({
        where: { activityId_studentId: { activityId: sum.id, studentId: s2.id } },
      });
      expect(e1?.level).toBe(4);
      expect(e2?.score).toBe(47);

      const audit = await prisma.auditLog.findFirst({
        where: { action: "OFFLINE_SYNC_CHANGED", entityId: `${form.id}:${s1.id}` },
      });
      expect(audit).toBeTruthy();
      expect((audit?.meta as any)?.old).toMatchObject({ level: 2 });
      expect((audit?.meta as any)?.new).toMatchObject({ level: 4 });
    } finally {
      await cleanupClass(cls.id);
    }
  });

  it("skips invalid offline items and students from another class", async () => {
    const { cls, students, activities } = await setup("Invalid");
    try {
      const [s1] = students;
      const [form] = activities;
      await actAs("teacherA");
      const res = await syncOfflineEntries([
        // Missing clientId
        { activityId: form.id, studentId: s1.id, status: "SCORED", level: 3 },
        // Missing activity
        { clientId: `x1-${uniqueSuffix()}`, activityId: "missing-activity", studentId: s1.id, status: "SCORED", level: 3 },
        // Student in another class
        { clientId: `x2-${uniqueSuffix()}`, activityId: form.id, studentId: IDS.studentAarav, status: "SCORED", level: 3 },
        // Invalid status
        { clientId: `x3-${uniqueSuffix()}`, activityId: form.id, studentId: s1.id, status: "BAD" as any, level: 3 },
        // Invalid level
        { clientId: `x4-${uniqueSuffix()}`, activityId: form.id, studentId: s1.id, status: "SCORED", level: 9 },
        // Valid summative impossible score on formative? score without level -> invalid level
        { clientId: `x5-${uniqueSuffix()}`, activityId: form.id, studentId: s1.id, status: "SCORED", score: 80 },
      ]);
      expect(res).toMatchObject({ success: true, synced: 0, conflicts: [], skipped: 6 });
      expect(await prisma.assessmentEntry.count({ where: { activityId: form.id } })).toBe(0);
    } finally {
      await cleanupClass(cls.id);
    }
  });

  it("creates a conflict for a stale score, shows both values, and resolves LOCAL and SERVER choices", async () => {
    const { cls, students, activities } = await setup("Conflicts");
    try {
      const [s1, s2] = students;
      const [form] = activities;
      await actAs("teacherA");
      await saveEntries(form.id, [{ studentId: s1.id, status: "SCORED", level: 2, comment: "Original" }]);
      const original = await prisma.assessmentEntry.findUnique({
        where: { activityId_studentId: { activityId: form.id, studentId: s1.id } },
      });
      await new Promise((r) => setTimeout(r, 15));

      // Another device changes the current value on the server.
      await saveEntries(form.id, [{ studentId: s1.id, status: "SCORED", level: 3, comment: "Server newer" }]);
      const serverEntry = await prisma.assessmentEntry.findUnique({
        where: { activityId_studentId: { activityId: form.id, studentId: s1.id } },
      });
      expect(serverEntry!.updatedAt.toISOString()).not.toBe(original!.updatedAt.toISOString());

      // First stale sync creates a conflict; it must not overwrite the server value.
      const clientLocal = `client-local-${uniqueSuffix()}`;
      const staleSync = await syncOfflineEntries([
        {
          clientId: clientLocal,
          activityId: form.id,
          studentId: s1.id,
          status: "SCORED",
          level: 4,
          comment: "Offline local",
          knownUpdatedAt: original!.updatedAt.toISOString(),
        },
      ]);
      expect(staleSync.success).toBe(true);
      expect(staleSync.synced).toBe(0);
      expect(staleSync.conflicts).toHaveLength(1);

      const afterStale = await prisma.assessmentEntry.findUnique({
        where: { activityId_studentId: { activityId: form.id, studentId: s1.id } },
      });
      expect(afterStale).toMatchObject({ status: "SCORED", level: 3, comment: "Server newer" });

      const open = await getOpenConflicts(form.id);
      expect(open.success).toBe(true);
      expect(open.data).toHaveLength(1);
      const conflict = (open.data as any[])[0];
      expect(conflict).toMatchObject({
        activityId: form.id,
        activityTitle: "Formative Offline",
        studentId: s1.id,
        studentName: "Offline Student One",
        local: { status: "SCORED", level: 4, comment: "Offline local" },
        server: { status: "SCORED", level: 3, comment: "Server newer" },
      });

      // Bad choice rejected
      expect((await resolveConflict(conflict.id, "WRONG" as any)).success).toBe(false);

      // Keep server value: entry stays at level 3; conflict becomes resolved.
      const keepServer = await resolveConflict(conflict.id, "SERVER");
      expect(keepServer.success).toBe(true);
      const afterServerChoice = await prisma.assessmentEntry.findUnique({
        where: { activityId_studentId: { activityId: form.id, studentId: s1.id } },
      });
      expect(afterServerChoice?.level).toBe(3);
      const resolved = await prisma.assessmentConflict.findUnique({ where: { id: conflict.id } });
      expect(resolved).toMatchObject({ resolved: true, resolvedChoice: "SERVER" });
      expect((await resolveConflict(conflict.id, "LOCAL")).error).toMatch(/already resolved/);
      expect(await prisma.auditLog.findFirst({ where: { action: "RESOLVE_CONFLICT", entityId: conflict.id } })).toBeTruthy();

      // Create a second conflict for the second student and keep the local value.
      await saveEntries(form.id, [{ studentId: s2.id, status: "SCORED", level: 1, comment: "Original 2" }]);
      const original2 = await prisma.assessmentEntry.findUnique({
        where: { activityId_studentId: { activityId: form.id, studentId: s2.id } },
      });
      await new Promise((r) => setTimeout(r, 15));
      await saveEntries(form.id, [{ studentId: s2.id, status: "SCORED", level: 2, comment: "Server 2" }]);
      const stale2 = await syncOfflineEntries([
        {
          clientId: `client-local2-${uniqueSuffix()}`,
          activityId: form.id,
          studentId: s2.id,
          status: "SCORED",
          level: 4,
          comment: "Offline local 2",
          knownUpdatedAt: original2!.updatedAt.toISOString(),
        },
      ]);
      const conflict2Id = stale2.conflicts[0].id;
      expect((await resolveConflict(conflict2Id, "LOCAL")).success).toBe(true);
      const afterLocal = await prisma.assessmentEntry.findUnique({
        where: { activityId_studentId: { activityId: form.id, studentId: s2.id } },
      });
      expect(afterLocal).toMatchObject({ status: "SCORED", level: 4, comment: "Offline local 2" });
      expect((await prisma.assessmentConflict.findUnique({ where: { id: conflict2Id } }))?.resolvedChoice).toBe("LOCAL");
      expect((await getOpenConflicts(form.id)).data).toEqual([]);
    } finally {
      await cleanupClass(cls.id);
    }
  });

  it("requires a reason and resets results to DRAFT when offline sync changes a SUBMITTED module", async () => {
    // Expected secure behaviour. Current code allows the sync without a reason and keeps SUBMITTED.
    const { cls, students, mod, activities } = await setup("PostSubmitSync");
    try {
      const [s1] = students;
      const [form, sum] = activities;
      await actAs("teacherA");
      await saveEntries(form.id, [{ studentId: s1.id, status: "SCORED", level: 2 }]);
      await prisma.assessmentEntry.upsert({
        where: { activityId_studentId: { activityId: sum.id, studentId: s1.id } },
        update: { status: "SCORED", score: 70 },
        create: { activityId: sum.id, studentId: s1.id, status: "SCORED", score: 70 },
      });
      await computeModuleResults(mod.id);
      await submitModuleResults(mod.id);

      const resultBefore = await prisma.moduleResult.findUnique({
        where: { moduleId_studentId: { moduleId: mod.id, studentId: s1.id } },
      });
      expect(resultBefore?.status).toBe("SUBMITTED");

      const res = await syncOfflineEntries(
        [
          {
            clientId: `post-submit-${uniqueSuffix()}`,
            activityId: form.id,
            studentId: s1.id,
            status: "SCORED",
            level: 4,
            comment: "Changed via offline after submit",
          },
        ],
        "Offline correction after submit"
      );
      expect(res.success).toBe(true);
      const resultAfter = await prisma.moduleResult.findUnique({
        where: { moduleId_studentId: { moduleId: mod.id, studentId: s1.id } },
      });
      expect(resultAfter?.status).toBe("DRAFT");
    } finally {
      await cleanupClass(cls.id);
    }
  });

  it("requires a reason and resets results to DRAFT when conflict resolution changes a SUBMITTED module", async () => {
    // Expected secure behaviour. Current resolveConflict keeps SUBMITTED and writes no reason.
    const { cls, students, mod, activities } = await setup("PostSubmitConflict");
    try {
      const [s1] = students;
      const [form, sum] = activities;
      await actAs("teacherA");
      await saveEntries(form.id, [{ studentId: s1.id, status: "SCORED", level: 2 }]);
      await prisma.assessmentEntry.upsert({
        where: { activityId_studentId: { activityId: sum.id, studentId: s1.id } },
        update: { status: "SCORED", score: 70 },
        create: { activityId: sum.id, studentId: s1.id, status: "SCORED", score: 70 },
      });
      await computeModuleResults(mod.id);
      await submitModuleResults(mod.id);

      const conflict = await prisma.assessmentConflict.create({
        data: {
          activityId: form.id,
          studentId: s1.id,
          localStatus: "SCORED",
          localLevel: 4,
          localComment: "Local after submit",
          serverStatus: "SCORED",
          serverLevel: 2,
          serverComment: null,
        },
      });
      const res = await resolveConflict(conflict.id, "LOCAL", "Conflict correction after submit");
      expect(res.success).toBe(true);
      const resultAfter = await prisma.moduleResult.findUnique({
        where: { moduleId_studentId: { moduleId: mod.id, studentId: s1.id } },
      });
      expect(resultAfter?.status).toBe("DRAFT");
    } finally {
      await cleanupClass(cls.id);
    }
  });
});
