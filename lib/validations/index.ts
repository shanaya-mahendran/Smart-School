import { z } from "zod";

export const enrollStudentSchema = z.object({
  name: z.string().min(2, "Name must be at least 2 characters"),
  email: z.string().email("Invalid email address"),
  password: z.string().min(6, "Password must be at least 6 characters").optional(),
  dateOfBirth: z.string().refine((val) => !isNaN(Date.parse(val)), "Invalid date of birth"),
  gender: z.enum(["MALE", "FEMALE", "OTHER"]),
  address: z.string().optional(),
  emergencyContact: z.string().optional(),
  guardianName: z.string().min(2, "Guardian name is required"),
  guardianPhone: z.string().min(5, "Guardian phone is required"),
  classId: z.string().optional(),
});

export const onboardStaffSchema = z.object({
  name: z.string().min(2, "Name must be at least 2 characters"),
  email: z.string().email("Invalid email address"),
  password: z.string().min(6, "Password must be at least 6 characters").optional(),
  department: z.string().min(2, "Department is required"),
  designation: z.string().min(2, "Designation is required"),
  dateOfJoining: z.string().refine((val) => !isNaN(Date.parse(val)), "Invalid date"),
  qualifications: z.string().optional(),
  specialization: z.string().optional(),
  role: z.enum(["TEACHER", "ADMIN"]).default("TEACHER"),
});

export const promoteStudentsSchema = z.object({
  fromClassId: z.string().min(1, "Source class is required"),
  toClassId: z.string().min(1, "Target class is required"),
});

export const markAttendanceSchema = z.object({
  classId: z.string().min(1, "Class is required"),
  date: z.string(),
  records: z.array(
    z.object({
      studentId: z.string(),
      status: z.enum(["PRESENT", "ABSENT", "LATE"]),
      remark: z.string().optional(),
    })
  ),
});

export const bulkGradeEntrySchema = z.object({
  examId: z.string().min(1, "Exam ID is required"),
  grades: z.array(
    z.object({
      studentId: z.string(),
      marksObtained: z.number().min(0, "Marks cannot be negative"),
      remarks: z.string().optional(),
    })
  ),
});

export const createInvoiceSchema = z.object({
  studentId: z.string().min(1, "Student is required"),
  dueDate: z.string(),
  totalAmount: z.number().positive("Amount must be positive"),
  discount: z.number().min(0).default(0),
  feeStructureId: z.string().optional(),
});

export const recordPaymentSchema = z.object({
  invoiceId: z.string().min(1, "Invoice ID is required"),
  amountPaid: z.number().positive("Amount must be positive"),
  method: z.enum(["CASH", "CARD", "ONLINE", "BANK_TRANSFER"]),
  transactionId: z.string().optional(),
  receivedBy: z.string().optional(),
});
