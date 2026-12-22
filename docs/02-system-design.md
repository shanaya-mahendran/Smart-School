# System Design Document (SDD) — Smart School Management System

## 1. Executive Summary & Architecture Overview
The Smart School Management System (SSMS) follows a modern multi-layer client-server architecture built on Next.js 14 (App Router), TypeScript, Prisma ORM, and Supabase services.

```
+-----------------------------------------------------------------------+
|                           CLIENT LAYER                                |
|  - Next.js 14 React Server Components (RSC)                           |
|  - Client Components (shadcn/ui, Framer Motion, Recharts)             |
|  - React Query (TanStack) Client Cache                                |
+-----------------------------------------------------------------------+
                                   |
                     HTTPS / JSON / Server Actions
                                   v
+-----------------------------------------------------------------------+
|                           SERVER LAYER                                |
|  - Next.js Middleware (Session & RBAC Validation)                      |
|  - Server Actions & API Routes (Business Logic & Validation via Zod)  |
|  - Prisma ORM (Data Access Layer & Query Builder)                      |
+-----------------------------------------------------------------------+
                                   |
                  Connection Pooling / SQL Protocol
                                   v
+-----------------------------------------------------------------------+
|                           DATABASE & CLOUD                             |
|  - Supabase PostgreSQL Database                                       |
|  - Signed Cookie Sessions (HMAC-SHA256, bcrypt passwords)            |
|  - Supabase Storage (Profile Photos & Document Storage)               |
+-----------------------------------------------------------------------+
```

---

## 2. Access Control Matrix (Role-Based Permissions)

| Module / Feature | Admin | Teacher | Student | Parent |
|---|:---:|:---:|:---:|:---:|
| User Enrollment / Onboarding | Full CRUD | Read-Only | Read-Only (Self) | Read-Only (Child) |
| Class & Timetable Setup | Full CRUD | Read-Only | Read-Only | Read-Only |
| Attendance Marking | Full CRUD | Write (Assigned Class) | Read-Only (Self) | Read-Only (Child) |
| Exam & Marks Entry | Full CRUD | Write (Assigned Class) | Read-Only (Self) | Read-Only (Child) |
| Grade Promotion Action | Executive Only | Denied | Denied | Denied |
| Fee Structure & Invoicing | Full CRUD | Denied | Read-Only (Self) | Read-Only (Child) |
| Payment Recording | Full CRUD | Denied | Denied | Denied |
| PDF ID Card & Report Generation | Full CRUD | Read-Only | Download (Self) | Download (Child) |

---

## 3. Server Actions & Endpoint Specifications

### Authentication & Profiles
- `auth.login(email, password)`: Verifies the email and bcrypt password hash against the Prisma `User` table, then sets an HTTP-only session cookie signed with HMAC-SHA256. `middleware.ts` validates the signature and role on each request.
- `auth.logout()`: Clears active session cookies and redirects to `/login`.
- `auth.getCurrentUser()`: Returns authenticated user record with attached role and profile context.

### Student Management
- `students.enrollStudent(formData)`: Validates payload with Zod, creates `User` record and linked `Student` profile in an atomic Prisma transaction.
- `students.updateStudent(id, data)`: Modifies demographic information for a given student ID.
- `students.promoteStudents(fromClassId, toClassId)`: Executive bulk Server Action that reassigns all active students in `fromClassId` to `toClassId`.

### Staff Management
- `staff.onboardStaff(formData)`: Registers a staff member (`User` + `Staff` records) with department and designation.
- `staff.assignClassTeacher(staffId, classId)`: Links a teacher to a specific class section.

### Attendance Module
- `attendance.markAttendance(classId, date, records)`: Mass inserts/upserts student attendance statuses (`PRESENT`, `ABSENT`, `LATE`) for a specific date.
- `attendance.getStudentAttendanceHistory(studentId)`: Fetches historical datewise attendance logs.

### Academic & Exams
- `timetable.upsertSlot(slotData)`: Creates or updates a timetable slot (classId, dayOfWeek, startTime, endTime, subject, teacherId).
- `exams.createExam(examData)`: Registers a new exam for a class.
- `grades.bulkSaveGrades(examId, gradesList)`: Atomically upserts student marks, computes grade letters (A+ to F), and calculates GPA points.
- `grades.getReportCardData(studentId)`: Aggregates student demographics, subject-wise scores, cumulative GPA, and attendance summary for PDF rendering.

### Fee & Finance Module
- `invoices.createFeeStructure(classId, feeType, amount, dueDate)`: Defines recurring fee component for a class.
- `invoices.generateClassInvoices(classId)`: Queries all enrolled students in `classId` and generates individual `Invoice` records deducting active `Scholarship` allocations.
- `invoices.recordPayment(invoiceId, amountPaid, method, transactionId)`: Creates a `Payment` record and updates invoice status (`PAID` or `PARTIALLY_PAID`).
- `invoices.flagOverdueInvoices()`: Scheduled/Cron task updating `UNPAID` past-due invoices to `OVERDUE`.
