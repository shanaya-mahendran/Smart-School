import { afterAll, describe, expect, it } from "@jest/globals";
import {
  addOutcome,
  addSupportNote,
  computeModuleResults,
  createActivity,
  createModule,
  deleteActivity,
  deleteModule,
  getActivityRoster,
  getClassGrid,
  getModuleDetail,
  getModuleResultsForStaff,
  getModules,
  getOpenConflicts,
  getSupportNotes,
  saveEntries,
  submitModuleResults,
} from "@/actions/assessment";
import { actAs, cleanupClass, createClassFixture, createModuleFixture, prisma, uniqueSuffix } from "../helpers/db";
import { FIXTURE_USERS, IDS } from "../helpers/fixtures";

const createdSubjectIds: string[] = [];
const createdModuleIds: string[] = [];

afterAll(async () => {
  if (createdModuleIds.length) await prisma.module.deleteMany({ where: { id: { in: createdModuleIds } } });
  if (createdSubjectIds.length) await prisma.subject.deleteMany({ where: { id: { in: createdSubjectIds } } });
  await prisma.$disconnect();
});

describe("item 3: teacher scope for assessment", () => {
  it("teacherB cannot read modules, grids, results, rosters or conflicts for teacherA's class", async () => {
    await actAs("teacherB");
    expect((await getModuleDetail(IDS.moduleScore)).success).toBe(false);
    expect((await getClassGrid(IDS.moduleScore)).success).toBe(false);
    expect((await getModuleResultsForStaff(IDS.moduleScore)).success).toBe(false);
    expect((await getActivityRoster(IDS.activityScoreForm)).success).toBe(false);

    const modules = await getModules();
    expect(modules.success).toBe(true);
    const ids = (modules.data as any[]).map((m) => m.id);
    expect(ids).not.toContain(IDS.moduleScore);
    expect(ids).not.toContain(IDS.moduleUnassigned);

    const conflicts = await getOpenConflicts();
    expect(conflicts.success).toBe(true);
    expect((conflicts.data as any[]).some((c) => c.activityId === IDS.activityConflictForm)).toBe(false);

    // TeacherB owns moduleMobile for class 6B and can read it.
    expect((await getModuleDetail(IDS.moduleMobile)).success).toBe(true);
    expect((await getClassGrid(IDS.moduleMobile)).success).toBe(true);
  });

  it("teacherB cannot change modules, scores or support notes for a class that is not assigned", async () => {
    await actAs("teacherB");
    const before = await prisma.assessmentEntry.findUnique({
      where: { activityId_studentId: { activityId: IDS.activityScoreForm, studentId: IDS.studentAarav } },
      select: { status: true, level: true, comment: true },
    });

    expect(
      (
        await saveEntries(IDS.activityScoreForm, [
          { studentId: IDS.studentAarav, status: "SCORED", level: 2, comment: "denied edit" },
        ])
      ).success
    ).toBe(false);
    const after = await prisma.assessmentEntry.findUnique({
      where: { activityId_studentId: { activityId: IDS.activityScoreForm, studentId: IDS.studentAarav } },
      select: { status: true, level: true, comment: true },
    });
    expect(after).toEqual(before);

    expect(
      (await createActivity({ moduleId: IDS.moduleScore, title: "Denied activity", type: "FORMATIVE" })).success
    ).toBe(false);
    expect(
      (await addOutcome({ moduleId: IDS.moduleScore, code: "DENY", description: "Should not be saved" })).success
    ).toBe(false);
    expect((await deleteActivity(IDS.activityScoreForm)).success).toBe(false);
    expect((await computeModuleResults(IDS.moduleScore)).success).toBe(false);
    expect((await submitModuleResults(IDS.moduleScore)).success).toBe(false);
    expect((await deleteModule(IDS.moduleScore)).success).toBe(false);
    expect((await addSupportNote({ studentId: IDS.studentAarav, note: "Denied note" })).success).toBe(false);
    expect((await getSupportNotes(IDS.studentAarav)).success).toBe(false);

    expect((await createModule({ subjectId: IDS.subjectMath, classId: IDS.class6A, title: "Denied module", term: "T1" })).success).toBe(false);
    // Class 6B is assigned to teacherB, but Mathematics is not.
    expect((await createModule({ subjectId: IDS.subjectMath, classId: IDS.class6B, title: "Wrong subject module", term: "T1" })).success).toBe(false);
  });

  it("denies a module in an assigned class when the subject is not assigned to the teacher", async () => {
    const { mod, subjectId } = await createModuleFixture({
      classId: IDS.class6A,
      title: `Item3 Unassigned Subject ${uniqueSuffix()}`,
      createdById: FIXTURE_USERS.admin.id,
    });
    createdModuleIds.push(mod.id);
    createdSubjectIds.push(subjectId);

    await actAs("teacherA");
    expect((await getModuleDetail(mod.id)).success).toBe(false);
    expect((await getClassGrid(mod.id)).success).toBe(false);
    expect((await getModules()).data as any[]).not.toEqual(
      expect.arrayContaining([expect.objectContaining({ id: mod.id })])
    );
    // TeacherA still reads their own assigned class/subject module.
    expect((await getModuleDetail(IDS.moduleScore)).success).toBe(true);
    expect((await getOpenConflicts()).success).toBe(true);
    expect(
      ((await getOpenConflicts()).data as any[]).some((c) => c.activityId === IDS.activityConflictForm)
    ).toBe(true);
  });

  it("allows an assigned teacher to create a module, activity and scores for the assigned class and subject", async () => {
    const title = `Item3 Allowed Module ${uniqueSuffix()}`;
    await actAs("teacherA");
    const modRes = await createModule({ subjectId: IDS.subjectMath, classId: IDS.class6A, title, term: "Item3 Term" });
    expect(modRes.success).toBe(true);
    const moduleId = (modRes.data as any).id;
    createdModuleIds.push(moduleId);

    const actRes = await createActivity({ moduleId, title: "Item3 Allowed Activity", type: "FORMATIVE" });
    expect(actRes.success).toBe(true);
    const activityId = (actRes.data as any).id;

    const saved = await saveEntries(activityId, [
      { studentId: IDS.studentAarav, status: "SCORED", level: 3, comment: "assigned teacher" },
    ]);
    expect(saved.success).toBe(true);
    expect((await getActivityRoster(activityId)).success).toBe(true);
  });

  it("denies teacherB writes on an isolated class owned by another teacher", async () => {
    const suffix = uniqueSuffix();
    const subject = await prisma.subject.create({
      data: { name: `Item3 Subject ${suffix}`, code: `I3${suffix.slice(0, 4)}`, gradeLevel: 6 },
    });
    createdSubjectIds.push(subject.id);
    const { cls, students } = await createClassFixture("Item3 Isolated", ["Item3 Student"], { classTeacherId: null });
    try {
      await prisma.timetable.create({
        data: {
          classId: cls.id,
          dayOfWeek: "MONDAY",
          startTime: "08:00",
          endTime: "09:00",
          subjectName: subject.name,
          teacherId: IDS.staffTeacherA,
        },
      });
      const mod = await prisma.module.create({
        data: {
          subjectId: subject.id,
          classId: cls.id,
          title: "Item3 Isolated Module",
          term: "T1",
          createdById: IDS.staffTeacherA,
        },
      });
      createdModuleIds.push(mod.id);
      const act = await prisma.activity.create({
        data: {
          moduleId: mod.id,
          title: "Item3 Isolated Activity",
          type: "FORMATIVE",
          activityDate: new Date("2026-09-01"),
          createdById: IDS.staffTeacherA,
        },
      });

      await actAs("teacherA");
      expect((await saveEntries(act.id, [{ studentId: students[0].id, status: "SCORED", level: 3 }])).success).toBe(
        true
      );

      await actAs("teacherB");
      expect((await getModuleDetail(mod.id)).success).toBe(false);
      expect((await saveEntries(act.id, [{ studentId: students[0].id, status: "SCORED", level: 1 }])).success).toBe(
        false
      );
    } finally {
      await cleanupClass(cls.id);
    }
  });
});
