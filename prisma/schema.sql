-- Deliverable 6: Database Schema Migration Script for Supabase (PostgreSQL)

-- Create ENUMs
CREATE TYPE "Role" AS ENUM ('ADMIN', 'TEACHER', 'STUDENT', 'PARENT');
CREATE TYPE "Gender" AS ENUM ('MALE', 'FEMALE', 'OTHER');
CREATE TYPE "DayOfWeek" AS ENUM ('MONDAY', 'TUESDAY', 'WEDNESDAY', 'THURSDAY', 'FRIDAY', 'SATURDAY', 'SUNDAY');
CREATE TYPE "ExamType" AS ENUM ('QUIZ', 'MID_TERM', 'FINAL');
CREATE TYPE "FeeType" AS ENUM ('TUITION', 'TRANSPORT', 'LAB', 'LIBRARY', 'SPORTS');
CREATE TYPE "InvoiceStatus" AS ENUM ('PAID', 'UNPAID', 'OVERDUE', 'PARTIALLY_PAID');
CREATE TYPE "PaymentMethod" AS ENUM ('CASH', 'CARD', 'ONLINE', 'BANK_TRANSFER');
CREATE TYPE "ScholarshipType" AS ENUM ('MERIT', 'NEED_BASED', 'SPORTS');

-- Create User Table
CREATE TABLE "User" (
    "id" TEXT NOT NULL PRIMARY KEY,
    "email" TEXT NOT NULL UNIQUE,
    "name" TEXT NOT NULL,
    "password" TEXT,
    "role" "Role" NOT NULL,
    "image" TEXT,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL
);

-- Create Staff Table
CREATE TABLE "Staff" (
    "id" TEXT NOT NULL PRIMARY KEY,
    "userId" TEXT NOT NULL UNIQUE,
    "staffId" TEXT NOT NULL UNIQUE,
    "department" TEXT NOT NULL,
    "designation" TEXT NOT NULL,
    "dateOfJoining" TIMESTAMP(3) NOT NULL,
    "qualifications" TEXT,
    "specialization" TEXT,
    CONSTRAINT "fk_staff_user" FOREIGN KEY ("userId") REFERENCES "User"("id") ON DELETE CASCADE
);

-- Create Class Table
CREATE TABLE "Class" (
    "id" TEXT NOT NULL PRIMARY KEY,
    "name" TEXT NOT NULL,
    "academicYear" TEXT NOT NULL,
    "roomNumber" TEXT,
    "capacity" INTEGER NOT NULL DEFAULT 40,
    "classTeacherId" TEXT UNIQUE,
    CONSTRAINT "fk_class_staff" FOREIGN KEY ("classTeacherId") REFERENCES "Staff"("id") ON DELETE SET NULL,
    CONSTRAINT "uq_class_name_year" UNIQUE ("name", "academicYear")
);

-- Create Student Table
CREATE TABLE "Student" (
    "id" TEXT NOT NULL PRIMARY KEY,
    "userId" TEXT NOT NULL UNIQUE,
    "dateOfBirth" TIMESTAMP(3) NOT NULL,
    "gender" "Gender" NOT NULL,
    "address" TEXT,
    "emergencyContact" TEXT,
    "guardianName" TEXT NOT NULL,
    "guardianPhone" TEXT NOT NULL,
    "enrollmentDate" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "isActive" BOOLEAN NOT NULL DEFAULT true,
    "classId" TEXT,
    CONSTRAINT "fk_student_user" FOREIGN KEY ("userId") REFERENCES "User"("id") ON DELETE CASCADE,
    CONSTRAINT "fk_student_class" FOREIGN KEY ("classId") REFERENCES "Class"("id") ON DELETE SET NULL
);

-- Create Timetable Table
CREATE TABLE "Timetable" (
    "id" TEXT NOT NULL PRIMARY KEY,
    "classId" TEXT NOT NULL,
    "dayOfWeek" "DayOfWeek" NOT NULL,
    "startTime" TEXT NOT NULL,
    "endTime" TEXT NOT NULL,
    "subjectName" TEXT NOT NULL,
    "teacherId" TEXT NOT NULL,
    CONSTRAINT "fk_timetable_class" FOREIGN KEY ("classId") REFERENCES "Class"("id") ON DELETE CASCADE,
    CONSTRAINT "fk_timetable_teacher" FOREIGN KEY ("teacherId") REFERENCES "Staff"("id") ON DELETE CASCADE,
    CONSTRAINT "uq_timetable_slot" UNIQUE ("classId", "dayOfWeek", "startTime")
);

-- Create Exam Table
CREATE TABLE "Exam" (
    "id" TEXT NOT NULL PRIMARY KEY,
    "title" TEXT NOT NULL,
    "classId" TEXT NOT NULL,
    "subject" TEXT NOT NULL,
    "examDate" TIMESTAMP(3) NOT NULL,
    "maxMarks" DOUBLE PRECISION NOT NULL,
    "passingMarks" DOUBLE PRECISION NOT NULL,
    "type" "ExamType" NOT NULL,
    "createdById" TEXT NOT NULL,
    CONSTRAINT "fk_exam_class" FOREIGN KEY ("classId") REFERENCES "Class"("id") ON DELETE CASCADE,
    CONSTRAINT "fk_exam_createdby" FOREIGN KEY ("createdById") REFERENCES "Staff"("id") ON DELETE CASCADE
);

-- Create Grade Table
CREATE TABLE "Grade" (
    "id" TEXT NOT NULL PRIMARY KEY,
    "studentId" TEXT NOT NULL,
    "examId" TEXT NOT NULL,
    "marksObtained" DOUBLE PRECISION NOT NULL,
    "grade" TEXT,
    "remarks" TEXT,
    CONSTRAINT "fk_grade_student" FOREIGN KEY ("studentId") REFERENCES "Student"("id") ON DELETE CASCADE,
    CONSTRAINT "fk_grade_exam" FOREIGN KEY ("examId") REFERENCES "Exam"("id") ON DELETE CASCADE,
    CONSTRAINT "uq_grade_student_exam" UNIQUE ("studentId", "examId")
);

-- Create Attendance Table
CREATE TABLE "Attendance" (
    "id" TEXT NOT NULL PRIMARY KEY,
    "studentId" TEXT NOT NULL,
    "date" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "status" TEXT NOT NULL,
    "remark" TEXT,
    CONSTRAINT "fk_attendance_student" FOREIGN KEY ("studentId") REFERENCES "Student"("id") ON DELETE CASCADE,
    CONSTRAINT "uq_attendance_student_date" UNIQUE ("studentId", "date")
);

-- Create FeeStructure Table
CREATE TABLE "FeeStructure" (
    "id" TEXT NOT NULL PRIMARY KEY,
    "classId" TEXT NOT NULL,
    "feeType" "FeeType" NOT NULL,
    "amount" DOUBLE PRECISION NOT NULL,
    "dueDate" INTEGER,
    CONSTRAINT "fk_feestructure_class" FOREIGN KEY ("classId") REFERENCES "Class"("id") ON DELETE CASCADE
);

-- Create Invoice Table
CREATE TABLE "Invoice" (
    "id" TEXT NOT NULL PRIMARY KEY,
    "invoiceNumber" TEXT NOT NULL UNIQUE,
    "studentId" TEXT NOT NULL,
    "issueDate" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "dueDate" TIMESTAMP(3) NOT NULL,
    "totalAmount" DOUBLE PRECISION NOT NULL,
    "discount" DOUBLE PRECISION NOT NULL DEFAULT 0,
    "status" "InvoiceStatus" NOT NULL DEFAULT 'UNPAID',
    "feeStructureId" TEXT,
    CONSTRAINT "fk_invoice_student" FOREIGN KEY ("studentId") REFERENCES "Student"("id") ON DELETE CASCADE,
    CONSTRAINT "fk_invoice_feestructure" FOREIGN KEY ("feeStructureId") REFERENCES "FeeStructure"("id") ON DELETE SET NULL
);

-- Create Payment Table
CREATE TABLE "Payment" (
    "id" TEXT NOT NULL PRIMARY KEY,
    "invoiceId" TEXT NOT NULL,
    "amountPaid" DOUBLE PRECISION NOT NULL,
    "paymentDate" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "transactionId" TEXT UNIQUE,
    "method" "PaymentMethod" NOT NULL,
    "receivedBy" TEXT,
    CONSTRAINT "fk_payment_invoice" FOREIGN KEY ("invoiceId") REFERENCES "Invoice"("id") ON DELETE CASCADE
);

-- Create Scholarship Table
CREATE TABLE "Scholarship" (
    "id" TEXT NOT NULL PRIMARY KEY,
    "studentId" TEXT NOT NULL,
    "name" TEXT NOT NULL,
    "amount" DOUBLE PRECISION NOT NULL,
    "type" "ScholarshipType" NOT NULL,
    "validUntil" TIMESTAMP(3) NOT NULL,
    "isActive" BOOLEAN NOT NULL DEFAULT true,
    CONSTRAINT "fk_scholarship_student" FOREIGN KEY ("studentId") REFERENCES "Student"("id") ON DELETE CASCADE
);

-- Create ParentChild Table
CREATE TABLE "ParentChild" (
    "id" TEXT NOT NULL PRIMARY KEY,
    "parentId" TEXT NOT NULL,
    "studentId" TEXT NOT NULL,
    "relationship" TEXT,
    CONSTRAINT "fk_pc_parent" FOREIGN KEY ("parentId") REFERENCES "User"("id") ON DELETE CASCADE,
    CONSTRAINT "fk_pc_student" FOREIGN KEY ("studentId") REFERENCES "Student"("id") ON DELETE CASCADE,
    CONSTRAINT "uq_pc_parent_student" UNIQUE ("parentId", "studentId")
);

-- Indexes for Query Performance
CREATE INDEX "idx_user_email" ON "User"("email");
CREATE INDEX "idx_user_role" ON "User"("role");
CREATE INDEX "idx_student_classid" ON "Student"("classId");
CREATE INDEX "idx_student_isactive" ON "Student"("isActive");
CREATE INDEX "idx_staff_staffid" ON "Staff"("staffId");
CREATE INDEX "idx_class_academicyear" ON "Class"("academicYear");
CREATE INDEX "idx_timetable_teacher" ON "Timetable"("teacherId");
CREATE INDEX "idx_exam_class_date" ON "Exam"("classId", "examDate");
CREATE INDEX "idx_grade_student" ON "Grade"("studentId");
CREATE INDEX "idx_attendance_date" ON "Attendance"("date");
CREATE INDEX "idx_invoice_student" ON "Invoice"("studentId");
CREATE INDEX "idx_invoice_status" ON "Invoice"("status");
CREATE INDEX "idx_invoice_duedate" ON "Invoice"("dueDate");
CREATE INDEX "idx_payment_invoice" ON "Payment"("invoiceId");
CREATE INDEX "idx_scholarship_student" ON "Scholarship"("studentId");

-- ---------- Module-Based Assessment (Proposal Phase 1) ----------
CREATE TYPE "ActivityType" AS ENUM ('FORMATIVE', 'SUMMATIVE');
CREATE TYPE "AssessmentStatus" AS ENUM ('PENDING', 'SCORED', 'EXCUSED');
CREATE TYPE "ResultStatus" AS ENUM ('DRAFT', 'SUBMITTED', 'RETURNED', 'MODERATED', 'RELEASED');

CREATE TABLE "Subject" (
    "id" TEXT NOT NULL PRIMARY KEY,
    "name" TEXT NOT NULL,
    "code" TEXT,
    "gradeLevel" INTEGER NOT NULL,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    CONSTRAINT "uq_subject_name_grade" UNIQUE ("name", "gradeLevel")
);

CREATE TABLE "Module" (
    "id" TEXT NOT NULL PRIMARY KEY,
    "subjectId" TEXT NOT NULL,
    "classId" TEXT NOT NULL,
    "title" TEXT NOT NULL,
    "term" TEXT NOT NULL,
    "notes" TEXT,
    "createdById" TEXT,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,
    CONSTRAINT "fk_module_subject" FOREIGN KEY ("subjectId") REFERENCES "Subject"("id") ON DELETE CASCADE,
    CONSTRAINT "fk_module_class" FOREIGN KEY ("classId") REFERENCES "Class"("id") ON DELETE CASCADE
);

CREATE TABLE "LearningOutcome" (
    "id" TEXT NOT NULL PRIMARY KEY,
    "moduleId" TEXT NOT NULL,
    "code" TEXT NOT NULL,
    "description" TEXT NOT NULL,
    "orderIndex" INTEGER NOT NULL DEFAULT 0,
    CONSTRAINT "fk_outcome_module" FOREIGN KEY ("moduleId") REFERENCES "Module"("id") ON DELETE CASCADE
);

CREATE TABLE "Activity" (
    "id" TEXT NOT NULL PRIMARY KEY,
    "moduleId" TEXT NOT NULL,
    "title" TEXT NOT NULL,
    "type" "ActivityType" NOT NULL,
    "activityDate" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "maxScore" DOUBLE PRECISION,
    "createdById" TEXT,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    CONSTRAINT "fk_activity_module" FOREIGN KEY ("moduleId") REFERENCES "Module"("id") ON DELETE CASCADE
);

CREATE TABLE "ActivityOutcome" (
    "activityId" TEXT NOT NULL,
    "outcomeId" TEXT NOT NULL,
    PRIMARY KEY ("activityId", "outcomeId"),
    CONSTRAINT "fk_ao_activity" FOREIGN KEY ("activityId") REFERENCES "Activity"("id") ON DELETE CASCADE,
    CONSTRAINT "fk_ao_outcome" FOREIGN KEY ("outcomeId") REFERENCES "LearningOutcome"("id") ON DELETE CASCADE
);

CREATE TABLE "AssessmentEntry" (
    "id" TEXT NOT NULL PRIMARY KEY,
    "activityId" TEXT NOT NULL,
    "studentId" TEXT NOT NULL,
    "status" "AssessmentStatus" NOT NULL DEFAULT 'PENDING',
    "level" INTEGER,
    "score" DOUBLE PRECISION,
    "comment" TEXT,
    "evidenceUrl" TEXT,
    "clientId" TEXT UNIQUE,
    "updatedById" TEXT,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,
    CONSTRAINT "fk_entry_activity" FOREIGN KEY ("activityId") REFERENCES "Activity"("id") ON DELETE CASCADE,
    CONSTRAINT "fk_entry_student" FOREIGN KEY ("studentId") REFERENCES "Student"("id") ON DELETE CASCADE,
    CONSTRAINT "uq_entry_activity_student" UNIQUE ("activityId", "studentId")
);

CREATE TABLE "AssessmentConflict" (
    "id" TEXT NOT NULL PRIMARY KEY,
    "activityId" TEXT NOT NULL,
    "studentId" TEXT NOT NULL,
    "localStatus" TEXT NOT NULL,
    "localLevel" INTEGER,
    "localScore" DOUBLE PRECISION,
    "localComment" TEXT,
    "localClientId" TEXT,
    "serverStatus" TEXT NOT NULL,
    "serverLevel" INTEGER,
    "serverScore" DOUBLE PRECISION,
    "serverComment" TEXT,
    "incomingAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "resolved" BOOLEAN NOT NULL DEFAULT false,
    "resolvedChoice" TEXT
);

CREATE TABLE "ModuleResult" (
    "id" TEXT NOT NULL PRIMARY KEY,
    "moduleId" TEXT NOT NULL,
    "studentId" TEXT NOT NULL,
    "formativeAverage" DOUBLE PRECISION,
    "summativeScore" DOUBLE PRECISION,
    "rawTotal" DOUBLE PRECISION,
    "finalGrade" TEXT,
    "status" "ResultStatus" NOT NULL DEFAULT 'DRAFT',
    "flagged" BOOLEAN NOT NULL DEFAULT false,
    "flagReason" TEXT,
    "missingCount" INTEGER NOT NULL DEFAULT 0,
    "computedAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "submittedAt" TIMESTAMP(3),
    "moderatedById" TEXT,
    "moderationNote" TEXT,
    "moderatedAt" TIMESTAMP(3),
    "releasedAt" TIMESTAMP(3),
    CONSTRAINT "fk_result_module" FOREIGN KEY ("moduleId") REFERENCES "Module"("id") ON DELETE CASCADE,
    CONSTRAINT "fk_result_student" FOREIGN KEY ("studentId") REFERENCES "Student"("id") ON DELETE CASCADE,
    CONSTRAINT "uq_result_module_student" UNIQUE ("moduleId", "studentId")
);

CREATE TABLE "SupportNote" (
    "id" TEXT NOT NULL PRIMARY KEY,
    "studentId" TEXT NOT NULL,
    "moduleId" TEXT,
    "outcomeId" TEXT,
    "note" TEXT NOT NULL,
    "action" TEXT,
    "createdById" TEXT,
    "createdByName" TEXT,
    "resolvedAt" TIMESTAMP(3),
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    CONSTRAINT "fk_support_student" FOREIGN KEY ("studentId") REFERENCES "Student"("id") ON DELETE CASCADE,
    CONSTRAINT "fk_support_outcome" FOREIGN KEY ("outcomeId") REFERENCES "LearningOutcome"("id") ON DELETE SET NULL
);

CREATE TABLE "Notice" (
    "id" TEXT NOT NULL PRIMARY KEY,
    "title" TEXT NOT NULL,
    "body" TEXT NOT NULL,
    "audienceRole" "Role",
    "classId" TEXT,
    "createdById" TEXT,
    "createdByName" TEXT,
    "publishedAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    CONSTRAINT "fk_notice_class" FOREIGN KEY ("classId") REFERENCES "Class"("id") ON DELETE SET NULL
);

CREATE TABLE "AuditLog" (
    "id" TEXT NOT NULL PRIMARY KEY,
    "actorId" TEXT,
    "actorName" TEXT,
    "action" TEXT NOT NULL,
    "entity" TEXT NOT NULL,
    "entityId" TEXT,
    "reason" TEXT,
    "meta" JSONB,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP
);

CREATE TABLE "Setting" (
    "key" TEXT NOT NULL PRIMARY KEY,
    "value" TEXT NOT NULL,
    "updatedAt" TIMESTAMP(3) NOT NULL
);

CREATE INDEX "idx_module_class" ON "Module"("classId");
CREATE INDEX "idx_module_subject" ON "Module"("subjectId");
CREATE INDEX "idx_outcome_module" ON "LearningOutcome"("moduleId");
CREATE INDEX "idx_activity_module" ON "Activity"("moduleId");
CREATE INDEX "idx_entry_student" ON "AssessmentEntry"("studentId");
CREATE INDEX "idx_result_student" ON "ModuleResult"("studentId");
CREATE INDEX "idx_support_student" ON "SupportNote"("studentId");
