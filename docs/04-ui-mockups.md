# UI Design System & Mockups — Smart School Management System

## 1. Design System & Aesthetics
- **Color Palette:**
  - Primary Accent: Deep Indigo / Electric Violet (`#4F46E5` / `#6366F1`)
  - Emerald Success: `#10B981` (Paid invoices, Present status)
  - Amber Warning: `#F59E0B` (Unpaid invoices, Late status)
  - Rose Danger: `#EF4444` (Overdue invoices, Absent status)
  - Background: Dark Mode (`#0F172A` Slate 900) & Light Glass (`#F8FAFC` Slate 50)
- **Typography:** Inter & Outfit sans-serif fonts.
- **Micro-Animations:** Powered by Framer Motion (`whileHover`, `whileTap`, `AnimatePresence` sheet modals, page entry slide-fades).

---

## 2. Page Layout Mockup Specifications

### A. Analytical Admin Dashboard Layout (`/dashboard/admin`)
```
+-----------------------------------------------------------------------------------+
|  [Logo] SmartSchool | Search (Ctrl+K)              [Bell (3)] [Dark/Light] (Avatar) |
+------------------+----------------------------------------------------------------+
|  Sidebar         |  Welcome back, Principal Admin!                                |
|                  |  +----------------+ +----------------+ +----------------+      |
|  - Dashboard     |  | Total Students | |  Total Staff   | | Monthly Revenue|      |
|  - Students      |  |    1,248       | |      84        | |    $48,500    |      |
|  - Staff         |  +----------------+ +----------------+ +----------------+      |
|  - Classes       |  +--------------------------------+ +------------------------+ |
|  - Timetable     |  | Revenue vs Targets (AreaChart) | | Attendance Breakdown   | |
|  - Attendance    |  | [ Jan | Feb | Mar | Apr ]      | | (PieChart: 92% Pres)  | |
|  - Exams & Grades|  +--------------------------------+ +------------------------+ |
|  - Finance       |  +-----------------------------------------------------------+ |
|  - Reports       |  | Recent Audit Log Activity                                 | |
|                  |  | * Teacher Smith entered marks for Grade 10-A Math         | |
|  [Logout]        |  | * New Invoice #INV-2026-089 generated for Student #104    | |
+------------------+----------------------------------------------------------------+
```

### B. Student Enrollment Drawer / Sheet Layout (`/dashboard/admin/students`)
```
+-----------------------------------------------------------------------------------+
|  Students Directory                [+ Enroll Student] [Export CSV] [Export XLSX]  |
|  [ Search student by name or ID... ]  [ Filter Class: Grade 10-A ]                 |
+-----------------------------------------------------------------------------------+
|  STUDENT NAME  | CLASS       | GUARDIAN NAME | GUARDIAN PHONE | STATUS | ACTIONS  |
|  Alice Johnson | Grade 10 - A| Robert Johnson| +1-555-0192    | ACTIVE | [Edit...] |
|  Bob Smith     | Grade 10 - B| Sarah Smith   | +1-555-0144    | ACTIVE | [Edit...] |
+-----------------------------------------------------------------------------------+
|  ENROLL NEW STUDENT (Slide-over Sheet Modal)                                       |
|  - Full Name:        [ Input text... ]                                            |
|  - Email Address:    [ Input email... ]                                           |
|  - Date of Birth:    [ DatePicker ]      - Gender: [ Select: Male/Female/Other ]  |
|  - Assign Class:     [ Dropdown: Grade 10 - A ]                                   |
|  - Guardian Name:    [ Input text... ]   - Phone:  [ Input phone... ]             |
|  - Emergency Contact:[ Input phone... ]                                           |
|  [ Cancel ]                                            [ Save & Enroll Student ]  |
+-----------------------------------------------------------------------------------+
```

### C. Printable PDF Student ID Card View (`/dashboard/admin/students/[id]/id-card`)
```
+---------------------------------------------------------------+
|                      STUDENT ID CARD                          |
|  +---------------------------------------------------------+  |
|  | [SCHOOL LOGO]  SMART ACADEMY HIGH SCHOOL                |  |
|  |                Official Student Identity Card           |  |
|  | +--------------+  Name:  Alice Johnson                  |  |
|  | |              |  ID:    STU-2026-0104                 |  |
|  | |  [ PHOTO ]   |  Class: Grade 10 - A                   |  |
|  | |              |  DOB:   14 May 2010                    |  |
|  | +--------------+  Phone: +1-555-0192                    |  |
|  | ------------------------------------------------------- |  |
|  | [|||||||||||||||||||| BARCODE]    [ QR CODE ]           |  |
|  +---------------------------------------------------------+  |
|  [ Download PDF Card ]                   [ Print Direct ]     |
+---------------------------------------------------------------+
```

### D. Printable Report Card Mockup (`/dashboard/admin/report-cards`)
```
+---------------------------------------------------------------+
|                  ACADEMIC REPORT CARD                         |
|  ACADEMIC YEAR: 2026-2027             TERM: MID-TERM EVAL    |
|  Student: Alice Johnson               Roll No: STU-104        |
|  Class:   Grade 10 - A                GPA:     3.85 / 4.0     |
+---------------------------------------------------------------+
| SUBJECT         | MARKS OBTAINED | MAX MARKS | GRADE | REMARK |
| Mathematics     |     94.5       |   100.0   |   A+  | Excell |
| Physics         |     88.0       |   100.0   |   A   | Good   |
| English Lit     |     91.0       |   100.0   |   A+  | V.Good |
+---------------------------------------------------------------+
| ATTENDANCE SUMMARY: 96% Present (48 / 50 Days)                 |
| TEACHER COMMENTS: Demonstrates outstanding critical thinking. |
|                                                               |
|  _____________________                ______________________  |
|  Class Teacher Sign                   Principal Signature     |
+---------------------------------------------------------------+
```
