import { afterAll, beforeEach, describe, expect, it } from "@jest/globals";
import bcrypt from "bcryptjs";
import { getDashboardAnalytics } from "@/actions/analytics";
import {
  getAttendanceByClassAndDate,
  getAttendanceLogs,
  getComprehensiveAttendanceOverview,
  getTeacherAssignedClassesAndSubjects,
  markAttendance,
} from "@/actions/attendance";
import { createClass, deleteClass, getClasses } from "@/actions/classes";
import { createExam, getExamWithGrades, getExams } from "@/actions/exams";
import {
  createFeeStructure,
  deleteFeeStructure,
  getFeeStructures,
  getInvoices as getFeeInvoices,
  getStudentInvoices,
} from "@/actions/fees";
import { bulkSaveGrades, getReportCardData } from "@/actions/grades";
import {
  flagOverdueInvoices,
  generateClassInvoices,
  getInvoices,
  recordPayment,
} from "@/actions/invoices";
import { applyScholarship, getScholarships, revokeScholarship } from "@/actions/scholarships";
import { getStaffList, onboardStaff } from "@/actions/staff";
import { enrollStudent, getStudentById, getStudents, promoteStudents } from "@/actions/students";
import {
  createTimetableSlot,
  deleteTimetableSlot,
  getAllClasses,
  getTeacherTimetable,
  getTimetableForClass,
} from "@/actions/timetable";
import { __getJar } from "../mocks/next-headers";
import { actAs, actAsNobody, cleanupClass, createClassFixture, prisma, uniqueSuffix } from "../helpers/db";
import { EMAILS, IDS, TEST_PASSWORD } from "../helpers/fixtures";
import { signInAsRaw } from "../helpers/session";
import {
  getActivityRoster,
  getAssessmentSettings,
  getClassGrid,
  getModuleDetail,
  getModules,
  getSubjects,
} from "@/actions/assessment";

describe("item 1: authentication and role checks on legacy actions", () => {
  beforeEach(() => {
    actAsNobody();
  });

  afterAll(async () => {
    await prisma.$disconnect();
  });

  it("denies unauthenticated reads from every legacy action", async () => {
    const reads = await Promise.all([
      getDashboardAnalytics(),
      getAttendanceByClassAndDate(IDS.class6A, "2026-11-20"),
      getAttendanceLogs(IDS.class6A, 11, 2026),
      getComprehensiveAttendanceOverview(IDS.class6A),
      getTeacherAssignedClassesAndSubjects(IDS.userTeacherA),
      getClasses(),
      getAllClasses(),
      getExams(),
      getExamWithGrades(IDS.examMath),
      getFeeStructures(),
      getFeeInvoices(),
      getInvoices(),
      getStudentInvoices(IDS.studentAarav),
      getScholarships(),
      getStaffList(),
      getStudents(),
      getStudentById(IDS.studentAarav),
      getTimetableForClass(IDS.class6A),
      getTeacherTimetable(IDS.staffTeacherA),
      getReportCardData(IDS.studentAarav),
    ]);
    for (const res of reads) {
      expect(res.success).toBe(false);
    }
    // No session cookie was created.
    expect(__getJar().token).toBeUndefined();
  });

  it("allows ADMIN to read admin-only data and denies other roles", async () => {
    for (const key of ["teacherA", "teacherB", "studentAarav", "parentA"] as const) {
      await actAs(key);
      expect((await getDashboardAnalytics()).success).toBe(false);
      expect((await getInvoices()).success).toBe(false);
      expect((await getStaffList()).success).toBe(false);
      expect((await getFeeStructures()).success).toBe(false);
      expect((await getFeeInvoices()).success).toBe(false);
      expect((await getScholarships()).success).toBe(false);
      if (key !== "teacherA") {
        expect((await getExamWithGrades(IDS.examMath)).success).toBe(false);
      }
    }
    await actAs("teacherA");
    expect((await getExamWithGrades(IDS.examMath)).success).toBe(true);
    await actAs("admin");
    expect((await getDashboardAnalytics()).success).toBe(true);
    expect((await getInvoices()).success).toBe(true);
    expect((await getExamWithGrades(IDS.examMath)).success).toBe(true);
    expect((await getStaffList()).success).toBe(true);
    expect((await getFeeStructures()).success).toBe(true);
    expect((await getFeeInvoices()).success).toBe(true);
    expect((await getScholarships()).success).toBe(true);
  });

  it("denies non-admin writes for classes, students, staff, attendance, fees, exams and scholarships", async () => {
    const { cls, students } = await createClassFixture("Item1 Denied Writes", ["Item1 Student One"]);
    const slot = await prisma.timetable.create({
      data: {
        classId: cls.id,
        dayOfWeek: "TUESDAY",
        startTime: "08:00",
        endTime: "09:00",
        subjectName: "Item1 Subject",
        teacherId: IDS.staffTeacherA,
      },
    });
    const fee = await prisma.feeStructure.create({
      data: { classId: cls.id, feeType: "TUITION", amount: 100, dueDate: 15 },
    });
    const invoice = await prisma.invoice.create({
      data: {
        invoiceNumber: `ITEM1-${uniqueSuffix()}`,
        studentId: students[0].id,
        dueDate: new Date("2027-01-15"),
        totalAmount: 100,
        status: "UNPAID",
      },
    });
    const exam = await prisma.exam.create({
      data: {
        title: "Item1 Exam",
        classId: cls.id,
        subject: "Item1 Subject",
        examDate: new Date("2026-10-01"),
        maxMarks: 100,
        passingMarks: 40,
        type: "QUIZ",
        createdById: IDS.staffTeacherA,
      },
    });
    const scholarship = await prisma.scholarship.create({
      data: {
        studentId: students[0].id,
        name: "Item1 Scholarship",
        amount: 50,
        type: "MERIT",
        validUntil: new Date("2027-01-01"),
      },
    });
    const email = `item1-staff-${uniqueSuffix()}@testschool.example`;
    const studentEmail = `item1-student-${uniqueSuffix()}@testschool.example`;
    try {
      for (const key of ["teacherB", "studentAarav", "parentA"] as const) {
        await actAs(key);
        expect((await createClass({ name: `Item1 Class ${uniqueSuffix()}`, academicYear: "2026-ITEM1" })).success).toBe(false);
        expect((await deleteClass(cls.id)).success).toBe(false);
        expect(
          (await enrollStudent({
            name: "Denied Student",
            email: studentEmail,
            password: "ValidPass!234",
            dateOfBirth: "2014-06-01",
            gender: "MALE",
            guardianName: "Denied Guardian",
            guardianPhone: "+94-000-000-0000",
          })).success
        ).toBe(false);
        expect((await promoteStudents(cls.id, cls.id)).success).toBe(false);
        expect(
          (await onboardStaff({
            name: "Denied Staff",
            email,
            password: "ValidPass!234",
            department: "Item1 Department",
            designation: "Item1 Designation",
            dateOfJoining: "2024-01-01",
            role: "TEACHER",
          })).success
        ).toBe(false);
        expect(
          (await markAttendance({
            classId: cls.id,
            date: "2026-12-21",
            records: [{ studentId: students[0].id, status: "PRESENT" }],
          })).success
        ).toBe(false);
        expect((await createFeeStructure({ classId: cls.id, feeType: "LAB", amount: 10 })).success).toBe(false);
        expect((await deleteFeeStructure(fee.id)).success).toBe(false);
        expect((await generateClassInvoices(cls.id, "2027-01-15")).success).toBe(false);
        expect((await recordPayment({ invoiceId: invoice.id, amountPaid: 100, method: "CASH" })).success).toBe(false);
        expect((await flagOverdueInvoices()).success).toBe(false);
        expect((await createExam({
          title: "Denied Exam",
          classId: cls.id,
          subject: "Item1 Subject",
          examDate: "2026-10-01",
          maxMarks: 100,
          passingMarks: 40,
          type: "QUIZ",
          createdById: IDS.staffTeacherA,
        })).success).toBe(false);
        expect((await bulkSaveGrades(exam.id, [{ studentId: students[0].id, marksObtained: 50 }])).success).toBe(false);
        expect(
          (await applyScholarship({
            studentId: students[0].id,
            name: "Denied Scholarship",
            amount: 10,
            type: "MERIT",
            validUntil: "2027-01-01",
          })).success
        ).toBe(false);
        expect((await revokeScholarship(scholarship.id)).success).toBe(false);
        expect(
          (await createTimetableSlot({
            classId: cls.id,
            dayOfWeek: "MONDAY",
            startTime: "12:00",
            endTime: "13:00",
            subjectName: "Denied Slot",
            teacherId: IDS.staffTeacherA,
          })).success
        ).toBe(false);
        expect((await deleteTimetableSlot(slot.id)).success).toBe(false);
      }

      // Nothing was created or changed by the denied calls.
      expect(await prisma.class.findUnique({ where: { id: cls.id } })).toBeTruthy();
      expect(await prisma.user.findUnique({ where: { email } })).toBeNull();
      expect(await prisma.user.findUnique({ where: { email: studentEmail } })).toBeNull();
      expect(await prisma.attendance.count({ where: { studentId: students[0].id } })).toBe(0);
      expect(await prisma.payment.count({ where: { invoiceId: invoice.id } })).toBe(0);
      expect(await prisma.scholarship.findUnique({ where: { id: scholarship.id } })).toMatchObject({ isActive: true });
      expect(await prisma.timetable.findUnique({ where: { id: slot.id } })).toBeTruthy();
      expect(await prisma.feeStructure.findUnique({ where: { id: fee.id } })).toBeTruthy();
    } finally {
      await prisma.class.deleteMany({ where: { name: { startsWith: "Item1 Class" }, academicYear: "2026-ITEM1" } });
      await prisma.user.deleteMany({ where: { email: { in: [email, studentEmail] } } });
      await cleanupClass(cls.id);
    }
  });

  it("requires sign-in and staff access for assessment setup and roster reads", async () => {
    const reads = await Promise.all([
      getSubjects(),
      getModules(),
      getModuleDetail(IDS.moduleScore),
      getAssessmentSettings(),
      getClassGrid(IDS.moduleScore),
      getActivityRoster(IDS.activityScoreForm),
    ]);
    for (const res of reads) expect(res.success).toBe(false);

    for (const key of ["studentAarav", "parentA"] as const) {
      await actAs(key);
      expect((await getSubjects()).success).toBe(false);
      expect((await getModules()).success).toBe(false);
      expect((await getModuleDetail(IDS.moduleScore)).success).toBe(false);
      expect((await getAssessmentSettings()).success).toBe(false);
      expect((await getClassGrid(IDS.moduleScore)).success).toBe(false);
      expect((await getActivityRoster(IDS.activityScoreForm)).success).toBe(false);
    }

    await actAs("teacherA");
    expect((await getSubjects()).success).toBe(true);
    expect((await getModules()).success).toBe(true);
    expect((await getModuleDetail(IDS.moduleScore)).success).toBe(true);
    expect((await getAssessmentSettings()).success).toBe(true);
    expect((await getClassGrid(IDS.moduleScore)).success).toBe(true);
    expect((await getActivityRoster(IDS.activityScoreForm)).success).toBe(true);
  });

  it("allows ADMIN to perform the same legacy writes", async () => {
    const { cls, students } = await createClassFixture("Item1 Admin Writes", ["Item1 Admin Student"]);
    try {
      await actAs("admin");
      expect((await markAttendance({
        classId: cls.id,
        date: "2026-12-21",
        records: [{ studentId: students[0].id, status: "PRESENT" }],
      })).success).toBe(true);
      expect((await createFeeStructure({ classId: cls.id, feeType: "LAB", amount: 100 })).success).toBe(true);
      expect((await generateClassInvoices(cls.id, "2027-01-15")).success).toBe(true);
      const invoice = await prisma.invoice.findFirst({ where: { studentId: students[0].id } });
      expect((await recordPayment({ invoiceId: invoice!.id, amountPaid: 100, method: "CASH" })).success).toBe(true);
      expect((await createExam({
        title: "Item1 Admin Exam",
        classId: cls.id,
        subject: "Item1 Subject",
        examDate: "2026-10-01",
        maxMarks: 100,
        passingMarks: 40,
        type: "QUIZ",
        createdById: IDS.staffTeacherA,
      })).success).toBe(true);
      const exam = await prisma.exam.findFirst({ where: { classId: cls.id } });
      expect((await bulkSaveGrades(exam!.id, [{ studentId: students[0].id, marksObtained: 50 }])).success).toBe(true);
      expect((await applyScholarship({
        studentId: students[0].id,
        name: "Item1 Admin Scholarship",
        amount: 10,
        type: "MERIT",
        validUntil: "2027-01-01",
      })).success).toBe(true);
      expect((await createTimetableSlot({
        classId: cls.id,
        dayOfWeek: "MONDAY",
        startTime: "12:00",
        endTime: "13:00",
        subjectName: "Item1 Admin Slot",
        teacherId: IDS.staffTeacherA,
      })).success).toBe(true);
    } finally {
      await cleanupClass(cls.id);
    }
  });
});

describe("item 1: ownership scoping for legacy reads", () => {
  beforeEach(() => {
    actAsNobody();
  });

  afterAll(async () => {
    await prisma.$disconnect();
  });

  it("scopes student lookups to the signed-in student, linked parent, assigned teacher or admin", async () => {
    // Parent
    await actAs("parentA");
    expect((await getStudents()).success).toBe(false);
    expect((await getStudentById(IDS.studentAarav)).success).toBe(true);
    expect((await getStudentById(IDS.studentBhavya)).success).toBe(false);

    // Student
    await actAs("studentAarav");
    expect((await getStudents()).success).toBe(false);
    expect((await getStudentById(IDS.studentAarav)).success).toBe(true);
    expect((await getStudentById(IDS.studentBhavya)).success).toBe(false);

    // Teachers: assigned class only
    await actAs("teacherA");
    const teacherAStudents = await getStudents();
    expect(teacherAStudents.success).toBe(true);
    expect((teacherAStudents.data as any[]).every((s) => s.classId === IDS.class6A)).toBe(true);
    expect((await getStudentById(IDS.studentAarav)).success).toBe(true);
    expect((await getStudents(undefined, IDS.class6B)).success).toBe(false);

    await actAs("teacherB");
    expect((await getStudents(undefined, IDS.class6A)).success).toBe(false);
    expect((await getStudentById(IDS.studentAarav)).success).toBe(false);
    expect((await getStudentById(IDS.studentDevika)).success).toBe(true);

    await actAs("admin");
    expect((await getStudentById(IDS.studentBhavya)).success).toBe(true);
  });

  it("scopes report cards, invoices, attendance and exams by role and ownership", async () => {
    await actAs("parentA");
    expect((await getReportCardData(IDS.studentAarav)).success).toBe(true);
    expect((await getReportCardData(IDS.studentBhavya)).success).toBe(false);
    expect((await getStudentInvoices(IDS.studentAarav)).success).toBe(true);
    expect((await getStudentInvoices(IDS.studentBhavya)).success).toBe(false);
    expect((await getStudentInvoices(IDS.studentAarav)).data).toBeInstanceOf(Array);
    const parentExams = (await getExams()).data as any[];
    expect(parentExams.length).toBeGreaterThan(0);
    expect(parentExams.every((e) => e.classId === IDS.class6A)).toBe(true);
    expect((await getTimetableForClass(IDS.class6A)).success).toBe(true);
    expect((await getTimetableForClass(IDS.class6B)).success).toBe(false);
    const parentAttendance = await getAttendanceByClassAndDate(IDS.class6A, "2026-11-02");
    expect(parentAttendance.success).toBe(true);
    expect((parentAttendance.data as any[]).map((s) => s.id)).toEqual([IDS.studentAarav]);
    expect((await getAttendanceByClassAndDate(IDS.class6B, "2026-11-02")).success).toBe(false);
    const parentLogs = await getAttendanceLogs(IDS.class6A, 11, 2026);
    expect(parentLogs.success).toBe(true);
    expect((parentLogs.data as any[]).every((l) => l.studentId === IDS.studentAarav)).toBe(true);

    await actAs("studentAarav");
    expect((await getReportCardData(IDS.studentAarav)).success).toBe(true);
    expect((await getReportCardData(IDS.studentBhavya)).success).toBe(false);
    expect((await getStudentInvoices(IDS.studentAarav)).success).toBe(true);
    expect((await getStudentInvoices(IDS.studentBhavya)).success).toBe(false);
    expect((await getTimetableForClass(IDS.class6A)).success).toBe(true);
    expect((await getTimetableForClass(IDS.class6B)).success).toBe(false);
    const studentLogs = await getAttendanceLogs(IDS.class6A, 11, 2026);
    expect(studentLogs.success).toBe(true);
    expect((studentLogs.data as any[]).every((l) => l.studentId === IDS.studentAarav)).toBe(true);

    await actAs("teacherA");
    expect((await getReportCardData(IDS.studentAarav)).success).toBe(true);
    expect((await getExams(IDS.class6A)).success).toBe(true);
    expect((await getExams(IDS.class6B)).success).toBe(false);
    expect((await getAttendanceByClassAndDate(IDS.class6A, "2026-11-02")).success).toBe(true);
    expect((await getAttendanceByClassAndDate(IDS.class6B, "2026-11-02")).success).toBe(false);
    expect((await getStudentInvoices(IDS.studentAarav)).success).toBe(false);

    await actAs("teacherB");
    expect((await getReportCardData(IDS.studentAarav)).success).toBe(false);
    expect((await getExams(IDS.class6A)).success).toBe(false);
    expect((await getExamWithGrades(IDS.examMath)).success).toBe(false);
    expect((await getAttendanceLogs(IDS.class6A, 11, 2026)).success).toBe(false);
  });

  it("lists only accessible classes and timetable data", async () => {
    await actAs("parentA");
    const parentClasses = await getClasses();
    expect(parentClasses.success).toBe(true);
    expect((parentClasses.data as any[]).map((c) => c.id)).toEqual([IDS.class6A]);
    expect((await getAllClasses()).data as any[]).toHaveLength(1);
    expect((await getTeacherTimetable(IDS.staffTeacherA)).success).toBe(false);

    await actAs("studentAarav");
    expect(((await getClasses()).data as any[]).map((c) => c.id)).toEqual([IDS.class6A]);
    expect((await getAllClasses()).data as any[]).toHaveLength(1);

    await actAs("teacherB");
    const teacherClasses = await getAllClasses();
    expect(teacherClasses.success).toBe(true);
    expect((teacherClasses.data as any[]).map((c) => c.id)).toEqual([IDS.class6B]);
    expect((await getTimetableForClass(IDS.class6A)).success).toBe(false);
    expect((await getTimetableForClass(IDS.class6B)).success).toBe(true);
    expect((await getTeacherTimetable(IDS.staffTeacherB)).success).toBe(true);
    expect((await getTeacherTimetable(IDS.staffTeacherA)).success).toBe(false);
    expect((await getAttendanceByClassAndDate(IDS.class6A, "2026-11-02")).success).toBe(false);

    await actAs("teacherA");
    expect((await getTeacherAssignedClassesAndSubjects(IDS.userTeacherB)).success).toBe(false);
    const assignments = await getTeacherAssignedClassesAndSubjects(IDS.userTeacherA);
    expect(assignments.success).toBe(true);
    expect((assignments.data as any[]).every((a) => a.classId === IDS.class6A)).toBe(true);
  });

  it("does not give all classes to a teacher account with no staff profile", async () => {
    const email = `nostaff-${uniqueSuffix()}@testschool.example`;
    const user = await prisma.user.create({
      data: { name: "No Staff Teacher", email, password: "not-used", role: "TEACHER" },
    });
    try {
      await signInAsRaw({ id: user.id, name: user.name, email, role: "TEACHER" });
      const res = await getTeacherAssignedClassesAndSubjects(user.id);
      expect(res.success).toBe(false);
    } finally {
      await prisma.user.deleteMany({ where: { id: user.id } });
    }
  });

  it("rejects teacherB saving grades for teacherA's class exam", async () => {
    const exam = await prisma.exam.create({
      data: {
        title: `Item1 Scope Exam ${uniqueSuffix()}`,
        classId: IDS.class6A,
        subject: "Mathematics Test",
        examDate: new Date("2026-10-01"),
        maxMarks: 100,
        passingMarks: 40,
        type: "QUIZ",
        createdById: IDS.staffTeacherA,
      },
    });
    try {
      await actAs("teacherB");
      const res = await bulkSaveGrades(exam.id, [{ studentId: IDS.studentAarav, marksObtained: 55 }]);
      expect(res.success).toBe(false);
      expect(await prisma.grade.count({ where: { examId: exam.id } })).toBe(0);

      await actAs("teacherA");
      expect((await bulkSaveGrades(exam.id, [{ studentId: IDS.studentAarav, marksObtained: 55 }])).success).toBe(true);
    } finally {
      await prisma.exam.deleteMany({ where: { id: exam.id } });
    }
  });
});
