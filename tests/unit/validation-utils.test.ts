import { describe, expect, it } from "@jest/globals";
import {
  bulkGradeEntrySchema,
  createInvoiceSchema,
  enrollStudentSchema,
  markAttendanceSchema,
  onboardStaffSchema,
  promoteStudentsSchema,
  recordPaymentSchema,
} from "@/lib/validations";
import {
  calculateGradeAndGPA,
  formatCurrency,
  generateInvoiceNumber,
  generateStaffId,
} from "@/lib/utils";

const validEnroll = {
  name: "Invented Student",
  email: "invented.student@testschool.example",
  password: "TestPass!2345",
  dateOfBirth: "2014-05-12",
  gender: "MALE",
  address: "Invented Address",
  emergencyContact: "+94-000-000-0001",
  guardianName: "Invented Guardian",
  guardianPhone: "+94-000-000-0002",
  classId: "cls-test-6a",
};

describe("validation schemas", () => {
  it("accepts a valid enrollment and rejects invalid fields", () => {
    expect(enrollStudentSchema.safeParse(validEnroll).success).toBe(true);
    expect(enrollStudentSchema.safeParse({ ...validEnroll, password: undefined }).success).toBe(false);
    expect(enrollStudentSchema.safeParse({ ...validEnroll, email: "not-an-email" }).success).toBe(false);
    expect(enrollStudentSchema.safeParse({ ...validEnroll, name: "A" }).success).toBe(false);
    expect(enrollStudentSchema.safeParse({ ...validEnroll, password: "123" }).success).toBe(false);
    expect(enrollStudentSchema.safeParse({ ...validEnroll, dateOfBirth: "not-a-date" }).success).toBe(false);
    expect(enrollStudentSchema.safeParse({ ...validEnroll, gender: "UNKNOWN" }).success).toBe(false);
    expect(enrollStudentSchema.safeParse({ ...validEnroll, guardianName: "" }).success).toBe(false);
    expect(enrollStudentSchema.safeParse({ ...validEnroll, guardianPhone: "123" }).success).toBe(false);
  });

  it("validates staff onboarding and limits roles to TEACHER or ADMIN", () => {
    const valid = {
      name: "Invented Teacher",
      email: "invented.teacher@testschool.example",
      password: "TestPass!2345",
      department: "Mathematics Test",
      designation: "Test Teacher",
      dateOfJoining: "2024-01-15",
      role: "TEACHER",
    };
    expect(onboardStaffSchema.safeParse(valid).success).toBe(true);
    const defaulted = onboardStaffSchema.parse({ ...valid, role: undefined });
    expect(defaulted.role).toBe("TEACHER");
    expect(onboardStaffSchema.safeParse({ ...valid, role: "ADMIN" }).success).toBe(true);
    expect(onboardStaffSchema.safeParse({ ...valid, role: "PARENT" }).success).toBe(false);
    expect(onboardStaffSchema.safeParse({ ...valid, role: "STUDENT" }).success).toBe(false);
    expect(onboardStaffSchema.safeParse({ ...valid, email: "bad" }).success).toBe(false);
    expect(onboardStaffSchema.safeParse({ ...valid, dateOfJoining: "nope" }).success).toBe(false);
    expect(onboardStaffSchema.safeParse({ ...valid, department: "X" }).success).toBe(false);
  });

  it("validates promotion, attendance, grades, invoices and payments", () => {
    expect(promoteStudentsSchema.safeParse({ fromClassId: "a", toClassId: "b" }).success).toBe(true);
    expect(promoteStudentsSchema.safeParse({ fromClassId: "", toClassId: "b" }).success).toBe(false);

    expect(
      markAttendanceSchema.safeParse({
        classId: "c1",
        date: "2026-11-10",
        records: [{ studentId: "s1", status: "PRESENT", remark: "ok" }],
      }).success
    ).toBe(true);
    expect(
      markAttendanceSchema.safeParse({
        classId: "c1",
        date: "2026-11-10",
        records: [{ studentId: "s1", status: "HOLIDAY" }],
      }).success
    ).toBe(false);
    expect(markAttendanceSchema.safeParse({ classId: "", date: "2026-11-10", records: [] }).success).toBe(false);

    expect(
      bulkGradeEntrySchema.safeParse({ examId: "e1", grades: [{ studentId: "s1", marksObtained: 55 }] }).success
    ).toBe(true);
    expect(
      bulkGradeEntrySchema.safeParse({ examId: "e1", grades: [{ studentId: "s1", marksObtained: -1 }] }).success
    ).toBe(false);

    expect(
      createInvoiceSchema.safeParse({ studentId: "s1", dueDate: "2026-12-01", totalAmount: 100 }).success
    ).toBe(true);
    expect(
      createInvoiceSchema.safeParse({ studentId: "s1", dueDate: "2026-12-01", totalAmount: 0 }).success
    ).toBe(false);

    expect(
      recordPaymentSchema.safeParse({ invoiceId: "i1", amountPaid: 50, method: "CASH" }).success
    ).toBe(true);
    expect(
      recordPaymentSchema.safeParse({ invoiceId: "i1", amountPaid: 0, method: "CASH" }).success
    ).toBe(false);
    expect(
      recordPaymentSchema.safeParse({ invoiceId: "i1", amountPaid: 50, method: "CHEQUE" }).success
    ).toBe(false);
  });
});

describe("utility functions", () => {
  it.each([
    [100, 100, "A+", 4.0],
    [90, 100, "A+", 4.0],
    [89.9, 100, "A", 4.0],
    [80, 100, "A", 4.0],
    [79.9, 100, "B", 3.0],
    [70, 100, "B", 3.0],
    [60, 100, "C", 2.0],
    [50, 100, "D", 1.0],
    [49.9, 100, "F", 0.0],
    [0, 100, "F", 0.0],
    [40, 50, "A", 4.0],
  ])("calculateGradeAndGPA(%s/%s) returns %s and %s", (marks, max, grade, gpa) => {
    expect(calculateGradeAndGPA(marks, max)).toEqual({ grade, gpa });
  });

  it("uses the default maxMarks of 100", () => {
    expect(calculateGradeAndGPA(75)).toEqual({ grade: "B", gpa: 3.0 });
  });

  it("formats currency and generates invoice and staff IDs", () => {
    expect(formatCurrency(1234.5)).toContain("1,234.50");
    expect(formatCurrency(0)).toContain("0.00");
    const year = new Date().getFullYear();
    expect(generateInvoiceNumber(7)).toBe(`INV-${year}-00007`);
    expect(generateInvoiceNumber(123456)).toBe(`INV-${year}-123456`);
    expect(generateStaffId(7)).toBe(`EMP-${year}-007`);
    expect(generateStaffId(1000)).toBe(`EMP-${year}-1000`);
  });
});
