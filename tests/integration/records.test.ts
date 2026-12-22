import { afterAll, beforeEach, describe, expect, it } from "@jest/globals";
import bcrypt from "bcryptjs";
import { markAttendance, getAttendanceByClassAndDate, getAttendanceLogs } from "@/actions/attendance";
import { enrollStudent, getStudentById, getStudents, promoteStudents } from "@/actions/students";
import { getStaffList, onboardStaff } from "@/actions/staff";
import { createClass, deleteClass, getClasses } from "@/actions/classes";
import { createSubject } from "@/actions/assessment";
import { bulkSaveGrades, getReportCardData } from "@/actions/grades";
import { createExam, getExamWithGrades } from "@/actions/exams";
import { createFeeStructure, deleteFeeStructure, getStudentInvoices } from "@/actions/fees";
import { generateClassInvoices, recordPayment, flagOverdueInvoices } from "@/actions/invoices";
import { createTimetableSlot, deleteTimetableSlot, getTeacherTimetable, getTimetableForClass } from "@/actions/timetable";
import { actAs, actAsNobody, cleanupClass, createClassFixture, prisma, uniqueSuffix } from "../helpers/db";
import { IDS } from "../helpers/fixtures";

describe("attendance, student and staff records, exams, fees and timetable", () => {
  beforeEach(() => {
    actAsNobody();
  });

  afterAll(async () => {
    await prisma.$disconnect();
  });

  it("marks, updates and reads attendance for a class", async () => {
    await actAs("admin");
    const { cls, students } = await createClassFixture("Attendance", ["Attendance One", "Attendance Two"]);
    try {
      const [s1, s2] = students;
      const first = await markAttendance({
        classId: cls.id,
        date: "2026-11-20",
        records: [
          { studentId: s1.id, status: "PRESENT", remark: "On time" },
          { studentId: s2.id, status: "ABSENT", remark: "Invented reason" },
        ],
      });
      expect(first).toMatchObject({ success: true, message: "Marked attendance for 2 students on 2026-11-20." });

      const rows = await prisma.attendance.findMany({ where: { studentId: { in: [s1.id, s2.id] } } });
      expect(rows).toHaveLength(2);
      expect(rows.find((r) => r.studentId === s1.id)).toMatchObject({ status: "PRESENT", remark: "On time" });
      expect(rows.find((r) => r.studentId === s2.id)).toMatchObject({ status: "ABSENT", remark: "Invented reason" });

      const second = await markAttendance({
        classId: cls.id,
        date: "2026-11-20",
        records: [
          { studentId: s1.id, status: "LATE", remark: "Late test" },
          { studentId: s2.id, status: "PRESENT" },
        ],
      });
      expect(second.success).toBe(true);
      const updated = await prisma.attendance.findMany({ where: { studentId: { in: [s1.id, s2.id] } } });
      expect(updated).toHaveLength(2);
      expect(updated.find((r) => r.studentId === s1.id)).toMatchObject({ status: "LATE", remark: "Late test" });
      expect(updated.find((r) => r.studentId === s2.id)?.status).toBe("PRESENT");

      const byClass = await getAttendanceByClassAndDate(cls.id, "2026-11-20");
      expect(byClass.success).toBe(true);
      expect((byClass.data as any[]).map((s) => s.user.name).sort()).toEqual(["Attendance One", "Attendance Two"]);
      expect((byClass.data as any[]).every((s) => Array.isArray(s.attendances))).toBe(true);

      const logs = await getAttendanceLogs(cls.id, 11, 2026);
      expect(logs.success).toBe(true);
      expect((logs.data as any[]).length).toBe(2);
      expect((logs.data as any[]).every((l) => l.student.classId === cls.id)).toBe(true);

      const otherMonth = await getAttendanceLogs(cls.id, 10, 2026);
      expect(otherMonth.success).toBe(true);
      expect(otherMonth.data).toEqual([]);
    } finally {
      await cleanupClass(cls.id);
    }
  });

  it("rejects invalid attendance input", async () => {
    await actAs("admin");
    const { cls, students } = await createClassFixture("BadAttendance", ["Bad Attendance One"]);
    try {
      const [s1] = students;
      const badStatus = await markAttendance({
        classId: cls.id,
        date: "2026-11-21",
        records: [{ studentId: s1.id, status: "HOLIDAY", remark: "bad" }],
      });
      expect(badStatus.success).toBe(false);

      const missingClass = await markAttendance({
        classId: "",
        date: "2026-11-21",
        records: [{ studentId: s1.id, status: "PRESENT" }],
      });
      expect(missingClass.success).toBe(false);

      const unknownStudent = await markAttendance({
        classId: cls.id,
        date: "2026-11-21",
        records: [{ studentId: "missing-student-id", status: "PRESENT" }],
      });
      expect(unknownStudent.success).toBe(false);
      expect(await prisma.attendance.count({ where: { studentId: s1.id } })).toBe(0);
    } finally {
      await cleanupClass(cls.id);
    }
  });

  it("enrolls a student atomically, hashes the password, rejects duplicates and invalid input", async () => {
    await actAs("admin");
    const { cls } = await createClassFixture("Enroll", []);
    const email = `enrolled-${uniqueSuffix()}@testschool.example`;
    try {
      const password = "EnrollPass!234";
      const res = await enrollStudent({
        name: "Invented Enrolled Student",
        email,
        password,
        dateOfBirth: "2014-06-01",
        gender: "FEMALE",
        address: "Invented Enrollment Address",
        emergencyContact: "+94-000-000-0011",
        guardianName: "Invented Enroll Guardian",
        guardianPhone: "+94-000-000-0012",
        classId: cls.id,
      });
      expect(res.success).toBe(true);
      expect(res.data.user).toMatchObject({ name: "Invented Enrolled Student", email, role: "STUDENT" });
      expect(res.data.classId).toBe(cls.id);
      expect(res.data.user.password).not.toBe(password);
      expect(res.data.user.password.startsWith("$2")).toBe(true);
      expect(await bcrypt.compare(password, res.data.user.password)).toBe(true);

      const duplicate = await enrollStudent({
        name: "Duplicate Student",
        email,
        password,
        dateOfBirth: "2014-06-01",
        gender: "MALE",
        guardianName: "Guardian",
        guardianPhone: "+94-000-000-0013",
      });
      expect(duplicate.success).toBe(false);
      expect(duplicate.error).toMatch(/already exists/);

      const found = await getStudents("Invented Enrolled Student");
      expect(found.success).toBe(true);
      expect((found.data as any[]).some((s) => s.user.email === email)).toBe(true);

      const byId = await getStudentById(res.data.id);
      expect(byId.success).toBe(true);
      expect(byId.data).toMatchObject({ id: res.data.id, classId: cls.id });
      expect((await getStudentById("missing-student")).error).toBe("Student not found.");
    } finally {
      await cleanupClass(cls.id);
      await prisma.user.deleteMany({ where: { email } });
    }
  });

  it("returns validation errors for invalid enrollment input", async () => {
    await actAs("admin");
    const invalidCases = [
      { email: "bad-email" },
      { name: "A" },
      { password: "123" },
      { guardianName: "" },
      { guardianPhone: "1" },
      { dateOfBirth: "not-a-date" },
      { gender: "UNKNOWN" },
    ];
    try {
      for (const patch of invalidCases) {
        const bad = await enrollStudent({
          name: "Valid Name",
          email: `valid-${uniqueSuffix()}@testschool.example`,
          password: "ValidPass!234",
          dateOfBirth: "2014-06-01",
          gender: "MALE",
          guardianName: "Valid Guardian",
          guardianPhone: "+94-000-000-0014",
          ...patch,
        });
        expect(bad.success).toBe(false);
      }
    } finally {
      await prisma.user.deleteMany({ where: { name: "Valid Name" } });
    }
  });

  it("promotes active students between classes and rejects invalid promotions", async () => {
    await actAs("admin");
    const from = await createClassFixture("PromoteFrom", ["Promotion One", "Promotion Two"]);
    const to = await createClassFixture("PromoteTo", []);
    try {
      const ok = await promoteStudents(from.cls.id, to.cls.id);
      expect(ok.success).toBe(true);
      expect(ok.data).toMatchObject({ promotedCount: 2, fromClassName: from.cls.name, toClassName: to.cls.name });
      const moved = await prisma.student.findMany({ where: { id: { in: from.students.map((s) => s.id) } } });
      expect(moved.every((s) => s.classId === to.cls.id)).toBe(true);

      const same = await promoteStudents(to.cls.id, to.cls.id);
      expect(same.success).toBe(false);
      expect(same.error).toMatch(/must be different/);

      const missing = await promoteStudents(from.cls.id, "missing-class-id");
      expect(missing.success).toBe(false);
      expect(missing.error).toMatch(/do not exist/);
    } finally {
      await cleanupClass(from.cls.id);
      await cleanupClass(to.cls.id);
    }
  });

  it("onboards staff with hashed password, validates role and rejects duplicates", async () => {
    await actAs("admin");
    const email = `staff-${uniqueSuffix()}@testschool.example`;
    try {
      const password = "StaffPass!234";
      const res = await onboardStaff({
        name: "Invented Onboarded Teacher",
        email,
        password,
        department: "Test Science",
        designation: "Test Teacher",
        dateOfJoining: "2024-02-01",
        role: "TEACHER",
      });
      expect(res.success).toBe(true);
      expect(res.data.user).toMatchObject({ name: "Invented Onboarded Teacher", email, role: "TEACHER" });
      expect(res.data.staffId).toMatch(/^EMP-\d{4}-\d{3}$/);
      expect(res.data.user.password).not.toBe(password);
      expect(await bcrypt.compare(password, res.data.user.password)).toBe(true);

      const duplicate = await onboardStaff({
        name: "Duplicate Staff",
        email,
        password: "DuplicatePass!234",
        department: "Test Science",
        designation: "Test Teacher",
        dateOfJoining: "2024-02-01",
        role: "TEACHER",
      });
      expect(duplicate.success).toBe(false);
      expect(duplicate.error).toMatch(/already exists/);

      const badRole = await onboardStaff({
        name: "Invalid Role Staff",
        email: `invalid-role-${uniqueSuffix()}@testschool.example`,
        password: "BadRolePass!234",
        department: "Test Science",
        designation: "Test Teacher",
        dateOfJoining: "2024-02-01",
        role: "PARENT",
      });
      expect(badRole.success).toBe(false);

      const missingDept = await onboardStaff({
        name: "Missing Dept Staff",
        email: `missing-dept-${uniqueSuffix()}@testschool.example`,
        password: "MissingDeptPass!234",
        department: "",
        designation: "Test Teacher",
        dateOfJoining: "2024-02-01",
        role: "TEACHER",
      });
      expect(missingDept.success).toBe(false);

      const list = await getStaffList();
      expect(list.success).toBe(true);
      expect((list.data as any[]).some((s) => s.user.email === email)).toBe(true);
    } finally {
      await prisma.user.deleteMany({ where: { email: { contains: "@testschool.example" }, name: { contains: "Staff" } } });
      await prisma.user.deleteMany({ where: { email } });
    }
  });

  it("creates and deletes classes and validates subject creation", async () => {
    await actAs("admin");
    const name = `Test Class Crud ${uniqueSuffix()}`;
    const created = await createClass({ name, academicYear: "2026-CRUD", roomNumber: "R-1", capacity: 30 });
    try {
      expect(created.success).toBe(true);
      expect(created.data).toMatchObject({ name, academicYear: "2026-CRUD", capacity: 30 });

      const duplicate = await createClass({ name, academicYear: "2026-CRUD" });
      expect(duplicate.success).toBe(false);
      expect(duplicate.error).toMatch(/already exists/);

      const list = await getClasses();
      expect(list.success).toBe(true);
      expect((list.data as any[]).some((c) => c.id === created.data.id)).toBe(true);

      const removed = await deleteClass(created.data.id);
      expect(removed.success).toBe(true);
      expect(await prisma.class.findUnique({ where: { id: created.data.id } })).toBeNull();
    } finally {
      await prisma.class.deleteMany({ where: { name } });
    }

    const subjectName = `Test Subject ${uniqueSuffix()}`;
    await actAs("admin");
    try {
      expect((await createSubject({ name: "A", gradeLevel: 6 })).error).toBe("Subject name is too short.");
      expect((await createSubject({ name: subjectName, gradeLevel: 0 })).error).toMatch(/Grade must be/);
      expect((await createSubject({ name: subjectName, gradeLevel: 14 })).error).toMatch(/Grade must be/);
      const ok = await createSubject({ name: subjectName, code: "TST6", gradeLevel: 6 });
      expect(ok.success).toBe(true);
      expect(ok.data).toMatchObject({ name: subjectName, code: "TST6", gradeLevel: 6 });
      const dup = await createSubject({ name: subjectName, gradeLevel: 6 });
      expect(dup.success).toBe(false);
      expect(dup.error).toMatch(/already exists/);
    } finally {
      await prisma.subject.deleteMany({ where: { name: subjectName } });
    }
  });

  it("saves exam grades and builds the report card data with GPA and attendance", async () => {
    await actAs("admin");
    const { cls, students } = await createClassFixture("Exams", ["Exam Student One", "Exam Student Two"]);
    try {
      const [s1, s2] = students;
      const examRes = await createExam({
        title: "Isolated Test Exam",
        classId: cls.id,
        subject: "Mathematics Test",
        examDate: "2026-10-15",
        maxMarks: 100,
        passingMarks: 40,
        type: "MID_TERM",
        createdById: IDS.staffTeacherA,
      });
      expect(examRes.success).toBe(true);
      const examId = (examRes.data as any).id;

      const saved = await bulkSaveGrades(examId, [
        { studentId: s1.id, marksObtained: 85, remarks: "Good test work" },
        { studentId: s2.id, marksObtained: 40 },
      ]);
      expect(saved.success).toBe(true);
      const grades = await prisma.grade.findMany({ where: { examId } });
      expect(grades.find((g) => g.studentId === s1.id)).toMatchObject({ marksObtained: 85, grade: "A", remarks: "Good test work" });
      expect(grades.find((g) => g.studentId === s2.id)).toMatchObject({ marksObtained: 40, grade: "F" });

      const invalid = await bulkSaveGrades(examId, [{ studentId: s1.id, marksObtained: -1 }]);
      expect(invalid.success).toBe(false);
      const unknownExam = await bulkSaveGrades("missing-exam", [{ studentId: s1.id, marksObtained: 50 }]);
      expect(unknownExam.success).toBe(false);
      expect(unknownExam.error).toBe("Exam not found.");

      const withGrades = await getExamWithGrades(examId);
      expect(withGrades.success).toBe(true);
      const roster = (withGrades.data as any).class.students;
      expect(roster).toHaveLength(2);
      expect(roster.find((s: any) => s.id === s1.id).grades[0].marksObtained).toBe(85);

      await prisma.attendance.createMany({
        data: [
          { studentId: s1.id, date: new Date("2026-11-02T00:00:00.000Z"), status: "PRESENT" },
          { studentId: s1.id, date: new Date("2026-11-03T00:00:00.000Z"), status: "ABSENT" },
        ],
      });
      const report = await getReportCardData(s1.id);
      expect(report.success).toBe(true);
      expect(report.data.grades).toHaveLength(1);
      expect(report.data.grades[0]).toMatchObject({ marksObtained: 85, gpa: 4, grade: "A" });
      expect(report.data.cumulativeGPA).toBe("4.00");
      expect(report.data).toMatchObject({ attendancePercentage: "50.0", totalDays: 2, presentDays: 1 });
      expect(report.data.student.user.name).toBe("Exam Student One");

      expect((await getReportCardData("missing-student")).error).toBe("Student not found.");
    } finally {
      await cleanupClass(cls.id);
    }
  });

  it("creates fee structures, generates invoices with scholarship discount, records payments and flags overdue", async () => {
    await actAs("admin");
    const { cls, students } = await createClassFixture("Fees", ["Fee Student One", "Fee Student Two"]);
    try {
      const [s1, s2] = students;
      const fee = await createFeeStructure({ classId: cls.id, feeType: "TUITION", amount: 5000, dueDate: 15 });
      expect(fee.success).toBe(true);
      await prisma.scholarship.create({
        data: {
          studentId: s2.id,
          name: "Isolated Test Scholarship",
          amount: 1000,
          type: "NEED_BASED",
          validUntil: new Date("2027-12-31"),
          isActive: true,
        },
      });

      const generated = await generateClassInvoices(cls.id, "2027-01-15");
      expect(generated).toMatchObject({ success: true, message: "Generated 2 invoice(s) for class successfully." });
      const invoices = await prisma.invoice.findMany({ where: { studentId: { in: [s1.id, s2.id] } }, orderBy: { totalAmount: "desc" } });
      expect(invoices).toHaveLength(2);
      const inv1 = invoices.find((i) => i.studentId === s1.id)!;
      const inv2 = invoices.find((i) => i.studentId === s2.id)!;
      expect(inv1).toMatchObject({ totalAmount: 5000, discount: 0, status: "UNPAID" });
      expect(inv2).toMatchObject({ totalAmount: 4000, discount: 1000, status: "UNPAID" });

      const partial = await recordPayment({ invoiceId: inv1.id, amountPaid: 2000, method: "CASH", receivedBy: "Office Test" });
      expect(partial.success).toBe(true);
      expect((await prisma.invoice.findUnique({ where: { id: inv1.id } }))?.status).toBe("PARTIALLY_PAID");
      const full = await recordPayment({ invoiceId: inv1.id, amountPaid: 3000, method: "CARD" });
      expect(full.success).toBe(true);
      expect((await prisma.invoice.findUnique({ where: { id: inv1.id } }))?.status).toBe("PAID");
      expect(await prisma.payment.count({ where: { invoiceId: inv1.id } })).toBe(2);

      expect((await recordPayment({ invoiceId: inv1.id, amountPaid: 0, method: "CASH" })).success).toBe(false);
      expect((await recordPayment({ invoiceId: inv1.id, amountPaid: 10, method: "CHEQUE" as any })).success).toBe(false);
      expect((await recordPayment({ invoiceId: "missing-invoice", amountPaid: 10, method: "CASH" })).error).toBe(
        "Invoice not found."
      );

      const ownInvoices = await getStudentInvoices(s1.id);
      expect(ownInvoices.success).toBe(true);
      expect((ownInvoices.data as any[]).map((i) => i.id)).toEqual([inv1.id]);

      await prisma.invoice.create({
        data: {
          invoiceNumber: `TST-OVERDUE-${uniqueSuffix()}`,
          studentId: s2.id,
          issueDate: new Date("2026-01-01"),
          dueDate: new Date("2026-02-01"),
          totalAmount: 500,
          status: "UNPAID",
        },
      });
      const overdue = await flagOverdueInvoices();
      expect(overdue.success).toBe(true);
      expect(overdue.updatedCount).toBeGreaterThanOrEqual(1);
      const overdueInvoice = await prisma.invoice.findFirst({ where: { studentId: s2.id, totalAmount: 500 } });
      expect(overdueInvoice?.status).toBe("OVERDUE");

      const del = await deleteFeeStructure((fee.data as any).id);
      expect(del.success).toBe(true);
    } finally {
      await cleanupClass(cls.id);
    }
  });

  it("creates, updates and deletes timetable slots", async () => {
    await actAs("admin");
    const { cls } = await createClassFixture("Timetable", []);
    try {
      const created = await createTimetableSlot({
        classId: cls.id,
        dayOfWeek: "WEDNESDAY",
        startTime: "10:00",
        endTime: "11:00",
        subjectName: "Test Mathematics",
        teacherId: IDS.staffTeacherA,
      });
      expect(created.success).toBe(true);
      const slotId = (created.data as any).id;

      const updated = await createTimetableSlot({
        classId: cls.id,
        dayOfWeek: "WEDNESDAY",
        startTime: "10:00",
        endTime: "11:30",
        subjectName: "Test Mathematics Updated",
        teacherId: IDS.staffTeacherA,
      });
      expect(updated.success).toBe(true);
      expect((updated.data as any).id).toBe(slotId);
      expect((updated.data as any).subjectName).toBe("Test Mathematics Updated");

      const forClass = await getTimetableForClass(cls.id);
      expect(forClass.success).toBe(true);
      expect(forClass.data).toHaveLength(1);
      expect((forClass.data as any[])[0].endTime).toBe("11:30");

      const forTeacher = await getTeacherTimetable(IDS.staffTeacherA);
      expect(forTeacher.success).toBe(true);
      expect((forTeacher.data as any[]).some((s) => s.id === slotId)).toBe(true);

      const removed = await deleteTimetableSlot(slotId);
      expect(removed.success).toBe(true);
      expect((await getTimetableForClass(cls.id)).data).toEqual([]);
    } finally {
      await prisma.timetable.deleteMany({ where: { classId: cls.id } });
      await cleanupClass(cls.id);
    }
  });
});
