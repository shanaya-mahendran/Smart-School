import { afterAll, beforeEach, describe, expect, it } from "@jest/globals";
import {
  approveVersion,
  createDraftFromPublished,
  createDraftVersion,
  ensureWeekConfig,
  generateDraft,
  getPublishedClassTimetable,
  getPublishedTeacherTimetable,
  getTimetableForClass,
  getVersionForAdmin,
  moveLesson,
  publishVersion,
  saveCombinedClass,
  saveRoom,
  saveSubjectRequirement,
  saveTeacherAssignment,
  saveTeacherWorkload,
  validateVersion,
} from "@/actions/timetable";
import { importLegacyTimetable } from "@/lib/timetable/import";
import { actAs, actAsNobody, prisma, uniqueSuffix } from "../helpers/db";
import { IDS } from "../helpers/fixtures";

async function makeTeacher(label: string) {
  const suffix = uniqueSuffix();
  const user = await prisma.user.create({
    data: { name: `Timetable ${label} Teacher`, email: `tt-teacher-${suffix}@testschool.example`, password: "not-used", role: "TEACHER" },
  });
  const staff = await prisma.staff.create({
    data: {
      userId: user.id,
      staffId: `TT-${suffix}`,
      department: "Timetable Test Department",
      designation: "Test Teacher",
      dateOfJoining: new Date("2024-01-01"),
    },
  });
  return { user, staff };
}

async function cleanupFixture(opts: {
  term: string;
  classIds: string[];
  subjectIds: string[];
  teacherUserIds: string[];
  staffIds: string[];
  roomIds?: string[];
}) {
  const versions = await prisma.timetableVersion.findMany({ where: { term: opts.term }, select: { id: true } });
  await prisma.lesson.deleteMany({ where: { versionId: { in: versions.map((v) => v.id) } } });
  await prisma.timetableVersion.deleteMany({ where: { term: opts.term } });
  await prisma.weekConfig.deleteMany({ where: { term: opts.term } });
  await prisma.combinedClass.deleteMany({ where: { teacherId: { in: opts.staffIds } } });
  await prisma.teacherAssignment.deleteMany({ where: { teacherId: { in: opts.staffIds } } });
  await prisma.teacherWorkload.deleteMany({ where: { teacherId: { in: opts.staffIds } } });
  await prisma.teacherAvailability.deleteMany({ where: { teacherId: { in: opts.staffIds } } });
  await prisma.subjectRequirement.deleteMany({ where: { classId: { in: opts.classIds } } });
  await prisma.class.deleteMany({ where: { id: { in: opts.classIds } } });
  await prisma.subject.deleteMany({ where: { id: { in: opts.subjectIds } } });
  if (opts.roomIds?.length) await prisma.room.deleteMany({ where: { id: { in: opts.roomIds } } });
  await prisma.staff.deleteMany({ where: { id: { in: opts.staffIds } } });
  await prisma.user.deleteMany({ where: { id: { in: opts.teacherUserIds } } });
}

describe("timetable redesign", () => {
  beforeEach(() => {
    actAsNobody();
  });

  afterAll(async () => {
    await prisma.$disconnect();
  });

  it("imports old Timetable rows as Term 1 2027 version 1 DRAFT and lists every unmapped value", async () => {
    const result = await importLegacyTimetable(prisma);
    const version = await prisma.timetableVersion.findUnique({
      where: { term_versionNumber: { term: "Term 1 2027", versionNumber: 1 } },
      include: { lessons: { include: { classes: true } } },
    });
    expect(version).toBeTruthy();
    expect(version).toMatchObject({ term: "Term 1 2027", versionNumber: 1, status: "DRAFT" });
    expect(version!.label).toBe("Imported legacy timetable");
    const issues = (version!.importIssues as any[]) || [];
    expect(Array.isArray(issues)).toBe(true);
    expect(issues.length).toBeGreaterThanOrEqual(1);
    for (const row of version!.lessons) {
      expect(row.versionId).toBe(version!.id);
      expect(row.classes.length).toBe(1);
    }
    // Seeded legacy rows use free-text subjects and 08:00-09:00 times that do not match configured periods.
    expect(issues.some((i) => /Science Test/.test(i.subjectName) && i.issues.some((x: string) => /Subject/.test(x)))).toBe(true);
    expect(issues.some((i) => /Mathematics Test/.test(i.subjectName) && i.issues.some((x: string) => /Time/.test(x)))).toBe(true);
    if (result.alreadyExists) expect(result.totalRows).toBe(0);
    else expect(result.totalRows).toBeGreaterThanOrEqual(2);
  });

  it("generates, validates, approves, publishes, keeps published snapshots immutable, and versions drafts", async () => {
    await actAs("admin");
    const term = `Term Workflow ${uniqueSuffix()}`;
    const suffix = uniqueSuffix();
    const weekRes = await ensureWeekConfig(term);
    const week = weekRes.data as any;
    const cls = await prisma.class.create({ data: { name: `TT Workflow Class ${suffix}`, academicYear: "2026-TT", roomNumber: "TT-1" } });
    const subject = await prisma.subject.create({ data: { name: `TT Workflow Subject ${suffix}`, code: "TTW", gradeLevel: 6 } });
    const teacher = await makeTeacher("Workflow");
    const roomRes = await saveRoom({ name: `TT Lab ${suffix}`, type: "LAB" });
    const room = roomRes.data as any;
    const oldTableCountBefore = await prisma.timetable.count();

    try {
      expect(weekRes.success).toBe(true);
      expect((await saveTeacherAssignment({ teacherId: teacher.staff.id, classId: cls.id, subjectId: subject.id })).success).toBe(true);
      expect((await saveTeacherWorkload({ teacherId: teacher.staff.id, maxPeriodsPerWeek: 10, maxConsecutivePeriods: 4 })).success).toBe(true);
      expect(
        (await saveSubjectRequirement({ classId: cls.id, subjectId: subject.id, periodsPerWeek: 4, doublePeriods: 1, preferredEarly: true, requiredRoomType: "LAB" })).success
      ).toBe(true);

      const draftRes = await createDraftVersion({ term, weekConfigId: week.id, label: "Workflow draft" });
      expect(draftRes.success).toBe(true);
      const draft = draftRes.data as any;
      expect(draft.versionNumber).toBe(1);
      expect(draft.status).toBe("DRAFT");

      const generated = await generateDraft(draft.id, draft.lockVersion);
      expect(generated.success).toBe(true);
      expect(generated.data.lockVersion).toBe(draft.lockVersion + 1);

      const validation = await validateVersion(draft.id);
      expect(validation.success).toBe(true);
      expect((validation.data as any).ok).toBe(true);

      // Stale lock cannot approve.
      expect((await approveVersion(draft.id, draft.lockVersion)).success).toBe(false);
      const approved = await approveVersion(draft.id, generated.data.lockVersion);
      expect(approved.success).toBe(true);
      expect((approved.data as any).status).toBe("APPROVED");

      const published = await publishVersion(draft.id, (approved.data as any).lockVersion);
      expect(published.success).toBe(true);
      expect((published.data as any).status).toBe("PUBLISHED");
      expect((published.data as any).snapshot).toBeTruthy();

      // Second publish of the same version fails. The unique term/version also blocks a duplicate version number.
      expect((await publishVersion(draft.id, (published.data as any).lockVersion)).success).toBe(false);
      await expect(
        prisma.timetableVersion.create({ data: { term, versionNumber: 1, status: "DRAFT", weekConfigId: week.id } })
      ).rejects.toThrow();

      const classViewBefore = await getPublishedClassTimetable(cls.id, term);
      const teacherViewBefore = await getPublishedTeacherTimetable(teacher.staff.id, term);
      expect(classViewBefore.success).toBe(true);
      expect(teacherViewBefore.success).toBe(true);
      const classLessonsBefore = (classViewBefore.data as any).snapshot.lessons;
      const teacherLessonsBefore = (teacherViewBefore.data as any).snapshot.lessons;
      expect(classLessonsBefore.map((l: any) => l.id).sort()).toEqual(teacherLessonsBefore.map((l: any) => l.id).sort());
      expect(classLessonsBefore.every((l: any) => l.classIds.includes(cls.id))).toBe(true);
      expect(teacherLessonsBefore.every((l: any) => l.teacherId === teacher.staff.id)).toBe(true);
      const oldPeriod = (classViewBefore.data as any).snapshot.periods.find((p: any) => p.dayIndex === 0 && p.periodIndex === 0);
      const oldClassName = cls.name;
      const oldRoomName = room.name;

      // Editing setup after publish must not change the published views or snapshot.
      await prisma.period.update({
        where: { weekConfigId_dayIndex_periodIndex: { weekConfigId: week.id, dayIndex: 0, periodIndex: 0 } },
        data: { startTime: "CHANGED", endTime: "CHANGED", type: "ASSEMBLY", label: "Late assembly" },
      });
      await prisma.class.update({ where: { id: cls.id }, data: { name: "Changed Class Name" } });
      await prisma.room.update({ where: { id: room.id }, data: { name: "Changed Room Name" } });

      const classViewAfter = await getPublishedClassTimetable(cls.id, term);
      const teacherViewAfter = await getPublishedTeacherTimetable(teacher.staff.id, term);
      const snapAfter = (classViewAfter.data as any).snapshot;
      expect(snapAfter.term).toBe(term);
      expect(snapAfter.versionNumber).toBe(1);
      expect(snapAfter.periods.find((p: any) => p.dayIndex === 0 && p.periodIndex === 0)).toMatchObject(oldPeriod);
      expect(snapAfter.classes.find((c: any) => c.id === cls.id)?.name).toBe(oldClassName);
      expect(snapAfter.rooms.find((r: any) => r.id === room.id)?.name).toBe(oldRoomName);
      expect((teacherViewAfter.data as any).snapshot.lessons.map((l: any) => l.id).sort()).toEqual(teacherLessonsBefore.map((l: any) => l.id).sort());

      // Editing published results creates a new draft and does not change version 1.
      const nextDraft = await createDraftFromPublished(draft.id);
      expect(nextDraft.success).toBe(true);
      expect((nextDraft.data as any).status).toBe("DRAFT");
      expect((nextDraft.data as any).versionNumber).toBe(2);
      const v1 = await prisma.timetableVersion.findUnique({ where: { id: draft.id } });
      expect(v1?.status).toBe("PUBLISHED");
      expect(v1?.snapshot).toEqual((published.data as any).snapshot);

      // Server actions do not write to the legacy Timetable table.
      expect(await prisma.timetable.count()).toBe(oldTableCountBefore);
    } finally {
      await cleanupFixture({
        term,
        classIds: [cls.id],
        subjectIds: [subject.id],
        teacherUserIds: [teacher.user.id],
        staffIds: [teacher.staff.id],
        roomIds: room ? [room.id] : [],
      });
    }
  });

  it("schedules a combined class once, moves lessons only when hard rules pass, and enforces access", async () => {
    await actAs("admin");
    const term = `Term Combined ${uniqueSuffix()}`;
    const suffix = uniqueSuffix();
    const weekRes = await ensureWeekConfig(term);
    const week = weekRes.data as any;
    const c1 = await prisma.class.create({ data: { name: `TT Combined A ${suffix}`, academicYear: "2026-TT" } });
    const c2 = await prisma.class.create({ data: { name: `TT Combined B ${suffix}`, academicYear: "2026-TT" } });
    const subject = await prisma.subject.create({ data: { name: `TT Music ${suffix}`, code: "TTM", gradeLevel: 6 } });
    const teacher = await makeTeacher("Combined");
    const otherTeacher = await makeTeacher("Other");

    try {
      expect((await saveTeacherWorkload({ teacherId: teacher.staff.id, maxPeriodsPerWeek: 4, maxConsecutivePeriods: 4 })).success).toBe(true);
      const combined = await saveCombinedClass({
        name: `TT Combined ${suffix}`,
        subjectId: subject.id,
        teacherId: teacher.staff.id,
        periodsPerWeek: 2,
        doublePeriods: 0,
        classIds: [c1.id, c2.id],
      });
      expect(combined.success).toBe(true);

      const draftRes = await createDraftVersion({ term, weekConfigId: week.id });
      const draft = draftRes.data as any;
      const generated = await generateDraft(draft.id, draft.lockVersion);
      expect(generated.success).toBe(true);
      const versionRes = await getVersionForAdmin(draft.id);
      const lessons = (versionRes.data as any).lessons;
      expect(lessons).toHaveLength(2);
      expect(lessons.every((l: any) => l.classes.length === 2)).toBe(true);

      // Moving onto the other combined lesson slot must fail (class and teacher clash).
      const first = lessons[0];
      const second = lessons[1];
      const clashMove = await moveLesson(draft.id, first.id, { dayIndex: second.dayIndex, periodIndex: second.periodIndex }, generated.data.lockVersion);
      expect(clashMove.success).toBe(false);
      expect((clashMove as any).issues?.some((i: any) => ["CLASS_CLASH", "TEACHER_CLASH"].includes(i.code))).toBe(true);

      // Move to a free valid slot.
      const occupied = new Set(lessons.map((l: any) => `${l.dayIndex}:${l.periodIndex}`));
      let free = { dayIndex: -1, periodIndex: -1 };
      for (let d = 0; d < 5 && free.dayIndex < 0; d++) {
        for (let p = 0; p < 8; p++) {
          if (!occupied.has(`${d}:${p}`)) {
            free = { dayIndex: d, periodIndex: p };
            break;
          }
        }
      }
      expect(free.dayIndex).toBeGreaterThanOrEqual(0);
      const moved = await moveLesson(draft.id, first.id, free, generated.data.lockVersion);
      expect(moved.success).toBe(true);
      expect((moved.data as any).lockVersion).toBe(generated.data.lockVersion + 1);

      // Stale lock is rejected for another edit.
      const staleMove = await moveLesson(draft.id, first.id, { dayIndex: 4, periodIndex: 7 }, generated.data.lockVersion);
      expect(staleMove.success).toBe(false);

      // Approve and publish.
      const approved = await approveVersion(draft.id, (moved.data as any).lockVersion);
      expect(approved.success).toBe(true);
      const published = await publishVersion(draft.id, (approved.data as any).lockVersion);
      expect(published.success).toBe(true);

      // Class and teacher views come from the same published lessons.
      const classA = await getPublishedClassTimetable(c1.id, term);
      const classB = await getPublishedClassTimetable(c2.id, term);
      const teacherView = await getPublishedTeacherTimetable(teacher.staff.id, term);
      expect(classA.success && classB.success && teacherView.success).toBe(true);
      const idsA = (classA.data as any).snapshot.lessons.map((l: any) => l.id).sort();
      const idsB = (classB.data as any).snapshot.lessons.map((l: any) => l.id).sort();
      const idsT = (teacherView.data as any).snapshot.lessons.map((l: any) => l.id).sort();
      expect(idsA).toEqual(idsT);
      expect(idsB).toEqual(idsT);
      expect(idsT).toHaveLength(2);

      // Teacher sees own published timetable only. Others are denied.
      await actAs("admin");
      expect((await getPublishedTeacherTimetable(teacher.staff.id, term)).success).toBe(true);
      expect((await getPublishedTeacherTimetable(otherTeacher.staff.id, term)).success).toBe(true);

      // Admin class view works for all classes; legacy getTimetableForClass is admin-only.
      expect((await getPublishedClassTimetable(c1.id, term)).success).toBe(true);
      expect((await getPublishedClassTimetable(c2.id, term)).success).toBe(true);
      expect((await getTimetableForClass(c1.id)).success).toBe(true);

      const teacherLogin = { email: teacher.user.email };
      const otherLogin = { email: otherTeacher.user.email };
      // Sign in as the timetable owner using a session fixture.
      const { signInAsRaw } = await import("../helpers/session");
      const { TEST_PASSWORD, EMAILS } = await import("../helpers/fixtures");
      void teacherLogin;
      void otherLogin;

      // Use real fixture teachers for the role checks to match the session mock.
      await actAs("teacherA");
      expect((await getPublishedTeacherTimetable(IDS.staffTeacherA, term)).success).toBe(true);
      expect((await getPublishedTeacherTimetable(IDS.staffTeacherB, term)).success).toBe(false);
      expect((await getPublishedClassTimetable(c1.id, term)).success).toBe(false);
      expect((await getTimetableForClass(c1.id)).success).toBe(false);

      await actAs("studentAarav");
      expect((await getPublishedTeacherTimetable(IDS.staffTeacherA, term)).success).toBe(false);
      expect((await getPublishedClassTimetable(c1.id, term)).success).toBe(false);
      expect((await getTimetableForClass(c1.id)).success).toBe(false);

      await actAs("parentA");
      expect((await getPublishedTeacherTimetable(IDS.staffTeacherA, term)).success).toBe(false);
      expect((await getPublishedClassTimetable(c1.id, term)).success).toBe(false);
      expect((await getTimetableForClass(c1.id)).success).toBe(false);

      actAsNobody();
      expect((await getPublishedTeacherTimetable(IDS.staffTeacherA, term)).success).toBe(false);
      expect((await getPublishedClassTimetable(c1.id, term)).success).toBe(false);

      void signInAsRaw;
      void TEST_PASSWORD;
      void EMAILS;
      expect(otherTeacher.staff.id).not.toBe(teacher.staff.id);
    } finally {
      await cleanupFixture({
        term,
        classIds: [c1.id, c2.id],
        subjectIds: [subject.id],
        teacherUserIds: [teacher.user.id, otherTeacher.user.id],
        staffIds: [teacher.staff.id, otherTeacher.staff.id],
      });
      await prisma.auditLog.deleteMany({ where: { action: "TIMETABLE_PUBLISHED", actorName: { contains: "Admin" } } }).catch(() => {});
    }
  });
});
