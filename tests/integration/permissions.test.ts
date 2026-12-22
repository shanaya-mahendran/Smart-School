import { afterAll, beforeEach, describe, expect, it } from "@jest/globals";
import {
  computeModuleResults,
  createModule,
  deleteModule,
  getActivityRoster,
  getAssessmentOverview,
  getAuditLogs,
  getChildModuleProgress,
  getModuleResultsForStaff,
  getMyChildren,
  getMyModuleProgress,
  getOpenConflicts,
  moderateModule,
  releaseModuleResults,
  saveEntries,
  submitModuleResults,
  updateAssessmentSettings,
} from "@/actions/assessment";
import { createNotice, deleteNotice, getAdminNotices, getMyNotices } from "@/actions/notices";
import { getReportCardData } from "@/actions/grades";
import { getStudentInvoices } from "@/actions/fees";
import { getStudents } from "@/actions/students";
import { markAttendance } from "@/actions/attendance";
import { createClass } from "@/actions/classes";
import { onboardStaff } from "@/actions/staff";
import { recordPayment } from "@/actions/invoices";
import { getDashboardAnalytics } from "@/actions/analytics";
import { __getJar } from "../mocks/next-headers";
import { actAs, actAsNobody, prisma, uniqueSuffix } from "../helpers/db";
import { FIXTURE_USERS, IDS, NAMES } from "../helpers/fixtures";

describe("new guarded actions: roles and data scoping", () => {
  beforeEach(() => {
    actAsNobody();
  });

  afterAll(async () => {
    await prisma.$disconnect();
  });

  it("rejects unauthenticated calls to guarded actions", async () => {
    const checks = await Promise.all([
      createNotice({ title: "Nope Notice", body: "Nope body text" }),
      getAdminNotices(),
      getMyNotices(),
      updateAssessmentSettings(0.7, 0.3),
      saveEntries(IDS.activityScoreForm, [{ studentId: IDS.studentAarav, status: "SCORED", level: 3 }]),
      computeModuleResults(IDS.moduleScore),
      getMyModuleProgress(),
      getChildModuleProgress(IDS.studentAarav),
      submitModuleResults(IDS.moduleScore),
      moderateModule(IDS.moduleRelease, "APPROVE"),
      releaseModuleResults(IDS.moduleRelease),
      getAssessmentOverview(),
      getAuditLogs(5),
      getOpenConflicts(),
      getModuleResultsForStaff(IDS.moduleRelease),
    ]);
    for (const res of checks) {
      expect(res.success).toBe(false);
    }
  });

  it("allows only ADMIN to publish, list admin notices, and delete notices", async () => {
    const title = `Permissions Notice ${uniqueSuffix()}`;
    for (const key of ["teacherA", "studentAarav", "parentA"] as const) {
      await actAs(key);
      const denied = await createNotice({ title, body: "Body for denied role test" });
      expect(denied.success).toBe(false);
      expect(denied.error).toMatch(/Only an administrator/);
      const adminList = await getAdminNotices();
      expect(adminList.success).toBe(false);
    }

    await actAs("admin");
    const created = await createNotice({ title, body: "Body for admin notice test" });
    expect(created.success).toBe(true);
    const adminList = await getAdminNotices();
    expect(adminList.success).toBe(true);
    expect((adminList.data as any[]).some((n) => n.title === title)).toBe(true);

    const noticeId = (created.data as any).id as string;
    const audit = await prisma.auditLog.findFirst({ where: { action: "CREATE_NOTICE", entityId: noticeId } });
    expect(audit).toBeTruthy();

    await actAs("teacherA");
    expect((await deleteNotice(noticeId)).success).toBe(false);

    await actAs("admin");
    expect((await deleteNotice(noticeId)).success).toBe(true);
    expect(await prisma.notice.findUnique({ where: { id: noticeId } })).toBeNull();
    expect(await prisma.auditLog.findFirst({ where: { action: "DELETE_NOTICE", entityId: noticeId } })).toBeTruthy();
  });

  it("lists notices for the signed-in role and linked class only", async () => {
    const titlesFor = async (key: keyof typeof FIXTURE_USERS) => {
      await actAs(key);
      const res = await getMyNotices();
      expect(res.success).toBe(true);
      return (res.data as any[]).map((n) => n.title);
    };

    const studentTitles = await titlesFor("studentAarav");
    expect(studentTitles).toContain("Test General Notice");
    expect(studentTitles).toContain("Test Student Class 6A Notice");
    expect(studentTitles).not.toContain("Test Parent Class 6A Notice");
    expect(studentTitles).not.toContain("Test Parent Class 6B Notice");
    expect(studentTitles).not.toContain("Test Teacher Notice");
    expect(studentTitles).not.toContain("Test Admin Notice");
    expect(studentTitles).not.toContain("Test Student Class 6B Notice");

    const parentTitles = await titlesFor("parentA");
    expect(parentTitles).toContain("Test General Notice");
    expect(parentTitles).toContain("Test Parent Class 6A Notice");
    expect(parentTitles).not.toContain("Test Parent Class 6B Notice");
    expect(parentTitles).not.toContain("Test Student Class 6A Notice");
    expect(parentTitles).not.toContain("Test Teacher Notice");

    const unlinkedTitles = await titlesFor("parentUnlinked");
    expect(unlinkedTitles).toContain("Test General Notice");
    expect(unlinkedTitles).not.toContain("Test Parent Class 6A Notice");
    expect(unlinkedTitles).not.toContain("Test Parent Class 6B Notice");

    const teacherTitles = await titlesFor("teacherA");
    expect(teacherTitles).toContain("Test General Notice");
    expect(teacherTitles).toContain("Test Teacher Notice");
    expect(teacherTitles).not.toContain("Test Parent Class 6A Notice");
    expect(teacherTitles).not.toContain("Test Admin Notice");
  });

  it("allows only ADMIN to update assessment weights and validates the values", async () => {
    try {
      for (const key of ["teacherA", "studentAarav", "parentA"] as const) {
        await actAs(key);
        const res = await updateAssessmentSettings(0.6, 0.4);
        expect(res.success).toBe(false);
      }

      await actAs("admin");
      const invalid = [
        [-0.1, 1.1],
        [1.1, -0.1],
        [0.5, 0.4],
        [0.4, 0.5],
        [Number.NaN, 0.3],
      ];
      for (const [f, s] of invalid) {
        const res = await updateAssessmentSettings(f, s);
        expect(res.success).toBe(false);
      }

      const ok = await updateAssessmentSettings(0.6, 0.4);
      expect(ok.success).toBe(true);
      const { getAssessmentSettings } = await import("@/actions/assessment");
      const settings = await getAssessmentSettings();
      expect(settings.success).toBe(true);
      expect(settings.data).toMatchObject({ formativeWeight: 0.6, summativeWeight: 0.4 });
      const audit = await prisma.auditLog.findFirst({ where: { action: "UPDATE_SETTINGS" } });
      expect(audit).toBeTruthy();
    } finally {
      await actAs("admin");
      await updateAssessmentSettings(0.7, 0.3);
    }
  });

  it("denies non-admin assessment review, moderation and release actions", async () => {
    for (const key of ["teacherA", "studentAarav", "parentA"] as const) {
      await actAs(key);
      expect((await getAssessmentOverview()).success).toBe(false);
      expect((await getAuditLogs(5)).success).toBe(false);
      expect((await moderateModule(IDS.moduleRelease, "APPROVE")).success).toBe(false);
      expect((await releaseModuleResults(IDS.moduleRelease)).success).toBe(false);
    }

    await actAs("admin");
    expect((await getAssessmentOverview()).success).toBe(true);
    expect((await getAuditLogs(5)).success).toBe(true);
  });

  it("denies STUDENT and PARENT access to staff assessment actions but allows staff to view", async () => {
    for (const key of ["studentAarav", "parentA"] as const) {
      await actAs(key);
      expect((await getModuleResultsForStaff(IDS.moduleRelease)).success).toBe(false);
      expect((await getOpenConflicts()).success).toBe(false);
      expect((await submitModuleResults(IDS.moduleScore)).success).toBe(false);
      expect((await saveEntries(IDS.activityScoreForm, [{ studentId: IDS.studentAarav, status: "PENDING" }])).success).toBe(
        false
      );
    }

    await actAs("teacherA");
    expect((await getModuleResultsForStaff(IDS.moduleRelease)).success).toBe(true);
    expect((await getOpenConflicts()).success).toBe(true);
  });

  it("scopes module progress and parent-child calls to the linked user", async () => {
    const suffix = uniqueSuffix();
    const releasedMod = await prisma.module.create({
      data: {
        subjectId: IDS.subjectMath,
        classId: IDS.class6A,
        title: `Test Released Module ${suffix}`,
        term: "Test Term",
      },
    });
    const draftMod = await prisma.module.create({
      data: {
        subjectId: IDS.subjectMath,
        classId: IDS.class6A,
        title: `Test Draft Module ${suffix}`,
        term: "Test Term",
      },
    });
    try {
      await prisma.moduleResult.createMany({
        data: [
          {
            moduleId: releasedMod.id,
            studentId: IDS.studentAarav,
            formativeAverage: 80,
            summativeScore: 90,
            rawTotal: 87,
            finalGrade: "A",
            status: "RELEASED",
            releasedAt: new Date(),
          },
          {
            moduleId: draftMod.id,
            studentId: IDS.studentAarav,
            formativeAverage: 30,
            summativeScore: 30,
            rawTotal: 30,
            finalGrade: "F",
            status: "DRAFT",
          },
        ],
      });

      await actAs("studentAarav");
      const own = await getMyModuleProgress();
      expect(own.success).toBe(true);
      const ownTitles = (own.data as any[]).map((r) => r.moduleTitle);
      expect(ownTitles).toContain(releasedMod.title);
      expect(ownTitles).not.toContain(draftMod.title);
      const releasedRow = (own.data as any[]).find((r) => r.moduleTitle === releasedMod.title);
      expect(releasedRow).toMatchObject({ finalGrade: "A", rawTotal: 87, summary: "Working very well in this module." });

      await actAs("studentBhavya");
      const otherStudent = await getMyModuleProgress();
      expect((otherStudent.data as any[]).map((r) => r.moduleTitle)).not.toContain(releasedMod.title);

      await actAs("parentA");
      const children = await getMyChildren();
      expect(children.success).toBe(true);
      expect(children.data).toEqual([
        { studentId: IDS.studentAarav, name: NAMES.studentAarav, className: "Grade 6 - A Test" },
      ]);
      const linked = await getChildModuleProgress(IDS.studentAarav);
      expect(linked.success).toBe(true);
      expect((linked.data as any[]).map((r) => r.moduleTitle)).toContain(releasedMod.title);
      expect((linked.data as any[]).map((r) => r.moduleTitle)).not.toContain(draftMod.title);

      const unlinkedBhavya = await getChildModuleProgress(IDS.studentBhavya);
      expect(unlinkedBhavya).toMatchObject({ success: false, error: "This child is not linked to your account." });

      await actAs("parentUnlinked");
      const unlinkedChildren = await getMyChildren();
      expect(unlinkedChildren).toMatchObject({ success: true, data: [] });
      expect((await getChildModuleProgress(IDS.studentAarav)).success).toBe(false);

      await actAs("teacherA");
      expect((await getMyModuleProgress()).error).toMatch(/Student access only/);
      expect((await getChildModuleProgress(IDS.studentAarav)).error).toMatch(/Parent access only/);
      expect((await getMyChildren()).error).toMatch(/Parent access only/);
    } finally {
      await prisma.module.deleteMany({ where: { id: { in: [releasedMod.id, draftMod.id] } } });
    }
  });
});

// The tests below check the security rules for existing server actions.
// They are expected to FAIL until those actions check the session and ownership.
describe("existing server actions: authorization expectations (real bugs)", () => {
  beforeEach(() => {
    actAsNobody();
  });

  afterAll(async () => {
    await prisma.$disconnect();
  });

  it("unauthenticated caller cannot read a student's report card", async () => {
    const res = await getReportCardData(IDS.studentBhavya);
    expect(res.success).toBe(false);
  });

  it("parent cannot read another child's report card", async () => {
    await actAs("parentA");
    const res = await getReportCardData(IDS.studentBhavya);
    expect(res.success).toBe(false);
  });

  it("parent cannot read another child's invoices", async () => {
    const invoice = await prisma.invoice.create({
      data: {
        invoiceNumber: `TST-LEAK-${uniqueSuffix()}`,
        studentId: IDS.studentBhavya,
        dueDate: new Date("2027-01-15"),
        totalAmount: 123,
        status: "UNPAID",
      },
    });
    try {
      await actAs("parentA");
      const res = await getStudentInvoices(IDS.studentBhavya);
      expect(res.success).toBe(false);
    } finally {
      await prisma.invoice.deleteMany({ where: { id: invoice.id } });
    }
  });

  it("student cannot list all students", async () => {
    await actAs("studentAarav");
    const res = await getStudents();
    expect(res.success).toBe(false);
  });

  it("parent cannot mark attendance", async () => {
    const date = new Date("2026-12-20T00:00:00.000Z");
    let res: any;
    try {
      await actAs("parentA");
      res = await markAttendance({
        classId: IDS.class6A,
        date: "2026-12-20",
        records: [{ studentId: IDS.studentBhavya, status: "ABSENT", remark: "Auth test" }],
      });
    } finally {
      await prisma.attendance.deleteMany({ where: { studentId: IDS.studentBhavya, date } });
    }
    expect(res.success).toBe(false);
  });

  it("student cannot create a class", async () => {
    const name = `Auth Test Class ${uniqueSuffix()}`;
    let res: any;
    try {
      await actAs("studentAarav");
      res = await createClass({ name, academicYear: "2026-AUTH-TEST" });
    } finally {
      await prisma.class.deleteMany({ where: { name, academicYear: "2026-AUTH-TEST" } });
    }
    expect(res.success).toBe(false);
  });

  it("parent cannot onboard a new ADMIN staff member", async () => {
    const email = `auth-staff-${uniqueSuffix()}@testschool.example`;
    let res: any;
    try {
      await actAs("parentA");
      res = await onboardStaff({
        name: "Invented Unauthorized Admin",
        email,
        department: "Test Department",
        designation: "Test Designation",
        dateOfJoining: "2024-01-15",
        role: "ADMIN",
      });
    } finally {
      await prisma.user.deleteMany({ where: { email } });
    }
    expect(res.success).toBe(false);
  });

  it("student cannot record a payment", async () => {
    const invoice = await prisma.invoice.create({
      data: {
        invoiceNumber: `TST-PAY-${uniqueSuffix()}`,
        studentId: IDS.studentAarav,
        dueDate: new Date("2027-01-15"),
        totalAmount: 100,
        status: "UNPAID",
      },
    });
    let res: any;
    try {
      await actAs("studentAarav");
      res = await recordPayment({ invoiceId: invoice.id, amountPaid: 100, method: "CASH" });
    } finally {
      await prisma.invoice.deleteMany({ where: { id: invoice.id } });
    }
    expect(res.success).toBe(false);
  });

  it("student cannot read admin dashboard analytics", async () => {
    await actAs("studentAarav");
    const res = await getDashboardAnalytics();
    expect(res.success).toBe(false);
  });

  it("unassigned teacher cannot create a module for another class", async () => {
    const title = `Auth Unassigned Module ${uniqueSuffix()}`;
    let res: any;
    try {
      await actAs("teacherB");
      res = await createModule({ subjectId: IDS.subjectMath, classId: IDS.class6A, title, term: "Term 1" });
    } finally {
      await prisma.module.deleteMany({ where: { title } });
    }
    expect(res.success).toBe(false);
  });

  it("unassigned teacher cannot view the activity roster of another class", async () => {
    await actAs("teacherB");
    const res = await getActivityRoster(IDS.activityUnassignedForm);
    expect(res.success).toBe(false);
  });

  it("unassigned teacher cannot save scores for another class", async () => {
    let res: any;
    try {
      await actAs("teacherB");
      res = await saveEntries(IDS.activityUnassignedForm, [
        { studentId: IDS.studentAarav, status: "SCORED", level: 3, comment: "Unauthorized edit" },
      ]);
    } finally {
      await prisma.assessmentEntry.deleteMany({
        where: { activityId: IDS.activityUnassignedForm, studentId: IDS.studentAarav },
      });
    }
    expect(res.success).toBe(false);
  });

  it("unassigned teacher cannot delete another class's module", async () => {
    const target = await createModuleFixtureForClass(IDS.class6A, "Auth Delete Target");
    try {
      await actAs("teacherB");
      const res = await deleteModule(target.id);
      expect(res.success).toBe(false);
    } finally {
      await prisma.module.deleteMany({ where: { id: target.id } });
    }
  });
});

async function createModuleFixtureForClass(classId: string, title: string) {
  return prisma.module.create({
    data: {
      subjectId: IDS.subjectMath,
      classId,
      title: `${title} ${uniqueSuffix()}`,
      term: "Term 1",
    },
  });
}
