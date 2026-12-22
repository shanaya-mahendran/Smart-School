# Smart School Management System (SSMS)

[![Next.js](https://img.shields.io/badge/Next.js-14.2-black?style=for-the-badge&logo=next.js)](https://nextjs.org/)
[![TypeScript](https://img.shields.io/badge/TypeScript-5.6-blue?style=for-the-badge&logo=typescript)](https://www.typescriptlang.org/)
[![Prisma](https://img.shields.io/badge/Prisma-5.20-2D3748?style=for-the-badge&logo=prisma)](https://www.prisma.io/)
[![Supabase](https://img.shields.io/badge/Supabase-PostgreSQL-3ECF8E?style=for-the-badge&logo=supabase)](https://supabase.com/)
[![Tailwind CSS](https://img.shields.io/badge/Tailwind-3.4-38B2AC?style=for-the-badge&logo=tailwind-css)](https://tailwindcss.com/)
[![License](https://img.shields.io/badge/License-Proprietary-red?style=for-the-badge)](#license--author)

> An enterprise-grade, multi-role **School Management System** built with **Next.js 14**, **Prisma ORM**, **Supabase PostgreSQL**, and **Tailwind CSS**. SSMS features 4 dedicated role-based portals (Admin, Teacher, Student, Parent), real-time timetable subscriptions, client-side PDF document generation, and subject-scoped access control.

---

## Table of Contents

- [Features Overview](#features-overview)
- [Architecture & Tech Stack](#architecture--tech-stack)
- [Role-Based Portals](#role-based-portals)
- [Database Schema & Models](#database-schema--models)
- [Getting Started](#getting-started)
  - [Prerequisites](#prerequisites)
  - [Installation](#installation)
  - [Environment Variables](#environment-variables)
  - [Database Setup & Seeding](#database-setup--seeding)
- [Default Seed Credentials](#default-seed-credentials)
- [Project Directory Structure](#project-directory-structure)
- [Server Actions & API Reference](#server-actions--api-reference)
- [PDF Generation Engine](#pdf-generation-engine)
- [Project Documentation](#project-documentation)
- [Key Design & Engineering Decisions](#key-design--engineering-decisions)
- [License & Author](#license--author)

---

## Features Overview

| Feature Category | Description | Supported Roles |
| :--- | :--- | :--- |
| **Authentication & RBAC** | bcryptjs password hashing, HMAC-signed HTTP-only session cookies, and role-based middleware route guards. | All Roles |
| **Analytics Dashboard** | Live metrics, student distribution area charts, and fee collection rate trackers. | Admin |
| **Student Registrar** | Enrollments, bulk grade-level promotion, student profiles, and digital ID card generation. | Admin |
| **Staff & Faculty** | Onboarding teacher profiles, subject assignments, and faculty roster management. | Admin |
| **Realtime Timetable** | Interactive schedule builder with Supabase Realtime live grid synchronization. | Admin, Teacher, Student |
| **Attendance Center** | Subject-scoped attendance marking, absence reason tracking, and monthly logs. | Admin, Teacher, Parent |
| **Exam & Grade Sheet** | Exam registry, auto-calculated letter grades (A+ to F), and 4.0 GPA computation. | Admin, Teacher, Student |
| **Financial Ledger** | Fee structure definitions, bulk invoice generation, scholarship awards, and offline payment processing. | Admin, Student, Parent |
| **PDF Engine** | Client-side generation of QR-coded Student ID Cards and official Academic Report Cards. | Admin, Student, Parent |
| **Module-Based Assessment** | Modules, learning outcomes, formative rubric levels, summative scores, 70/30 module grades, moderation, release, early-support prompts and offline scoring with sync. See [docs/09-assessment-implementation.md](docs/09-assessment-implementation.md). | Admin, Teacher, Student, Parent |
| **Parent Notices & Audit Log** | Role/class-targeted notices for students and parents; audit log of score changes, moderation and releases. | Admin, Teacher, Student, Parent |

---

## Architecture & Tech Stack

```
 ┌─────────────────────────────────────────────────────────┐
 │                      Next.js 14                         │
 │        App Router · Server Actions · React 18           │
 └──────────────┬───────────────────────────┬──────────────┘
                │                           │
 ┌──────────────▼──────────────┐ ┌──────────▼──────────────┐
 │     UI & PDF Components     │ │   Session Cookie Auth   │
 │ Tailwind CSS · Framer Motion│ │ BcryptJS · Zod Schemas  │
 │ React-PDF · Recharts · Toast│ └─────────────────────────┘
 └─────────────────────────────┘
                │
 ┌──────────────▼──────────────────────────────────────────┐
 │                       Prisma ORM                        │
 │           14 Schema Models · Type-Safe Queries          │
 └──────────────┬───────────────────────────┬──────────────┘
                │ (Pooler: Port 6543)       │ (Direct: 5432)
 ┌──────────────▼──────────────┐ ┌──────────▼──────────────┐
 │  Supabase Transaction Pool  │ │  Prisma Schema Push     │
 └──────────────┬──────────────┘ └──────────┬──────────────┘
                │                           │
 ┌──────────────▼───────────────────────────▼──────────────┐
 │                  Supabase PostgreSQL                    │
 └─────────────────────────────────────────────────────────┘
```

### Core Technologies

- **Framework**: [Next.js 14](https://nextjs.org/) (App Router, Server Components & Server Actions)
- **Language**: [TypeScript 5.6](https://www.typescriptlang.org/)
- **Database**: PostgreSQL via [Supabase](https://supabase.com/)
- **ORM**: [Prisma 5.20](https://www.prisma.io/)
- **Styling & Animation**: [Tailwind CSS 3](https://tailwindcss.com/) + [Framer Motion](https://www.framer.com/motion/)
- **Data Visualization**: [Recharts](https://recharts.org/)
- **Document Generation**: [@react-pdf/renderer](https://react-pdf.org/) & [qrcode.react](https://www.npmjs.com/package/qrcode.react)
- **Forms & Validation**: [React Hook Form](https://react-hook-form.com/) & [Zod](https://zod.dev/)

---

## Role-Based Portals

### Admin Portal (`/admin`)
- **Dashboard Overview**: Metrics for total active students, faculty, classes, fee collection progress, and upcoming exams.
- **Class Registrar (`/admin/classes`)**: Create grade sections, set student capacity, assign class teachers.
- **Student Management (`/admin/students`)**: Atomic student enrollment via Prisma transactions, bulk grade-level promotion, and downloadable student ID cards.
- **Staff Roster (`/admin/staff`)**: Onboard teachers and manage staff records.
- **Real-Time Timetable (`/admin/timetable`)**: Interactive schedule grid synced across active client sessions using Supabase Realtime.
- **Attendance Command Center (`/admin/attendance`)**: Mark daily rosters, inspect finished vs upcoming scheduled classes, and view student attendance analytics.
- **Exam & Grade Registry (`/admin/exams`, `/admin/grades`)**: Configure exam schedules and input bulk grade marks with automated GPA calculation.
- **Financial Suite (`/admin/invoices`, `/admin/fee-structure`, `/admin/scholarships`)**: Manage tuition/lab fee structures, issue class-wide invoices, award/revoke scholarships, and record offline payments.
- **Report Cards (`/admin/report-cards`)**: Generate and export official academic report cards in PDF format.

### Teacher Portal (`/teacher`)
- **Faculty Dashboard**: Personalized timetable overview, assigned classes, and subject responsibilities.
- **Teaching Schedule (`/teacher/timetable`)**: Filtered weekly timetable grid specific to the logged-in teacher.
- **Subject-Scoped Attendance (`/teacher/attendance`)**: Role-restricted attendance marking (teachers can only access their assigned classes/subjects).
- **Grade Entry (`/teacher/grades`)**: Enter marks for assigned subjects with real-time GPA and letter grade calculation.

### Student Portal (`/student`)
- **Student Dashboard**: Real-time view of cumulative GPA, attendance rate %, active scholarships, and announcements.
- **Class Schedule (`/student/timetable`)**: View enrolled class timetable.
- **Academic Performance (`/student/grades`)**: Detailed breakdown of exam results, subject scores, and cumulative GPA tracking.
- **Billing & Invoices (`/student/invoices`)**: Review tuition invoices, applied scholarship discounts, payment history, and overdue status.

### Parent Portal (`/parent`)
- **Guardian Dashboard**: Monitor linked child's academic health, cumulative GPA, and attendance standing.
- **Attendance Log (`/parent/attendance`)**: Date-wise attendance history with absence notes and reasons.
- **Child Report Card (`/parent/report-cards`)**: Access full academic results and download official PDF report cards.
- **Fee Invoices (`/parent/invoices`)**: View outstanding fee balances and payment transaction records.

---

## Database Schema & Models

The database comprises **14 relational models** managed via Prisma:

| Model | Purpose |
| :--- | :--- |
| `User` | Core authentication record containing email, hashed password, and role identifier. |
| `Student` | Profile record extending `User`, linked to an assigned `Class`. |
| `Staff` | Faculty profile record extending `User`. |
| `Class` | Academic grade section (e.g., Grade 10 - A, Grade 11 - Science). |
| `Timetable` | Weekly scheduled period slot connecting Class, Teacher, Subject, Day, and Time. |
| `Exam` | Exam record detailing title, subject, exam type, max marks, passing mark, and date. |
| `Grade` | Student exam mark entry with computed letter grade and GPA points. |
| `Attendance` | Daily student attendance log (PRESENT, ABSENT, LATE) with optional remarks. |
| `FeeStructure` | Component-based fee setup (Tuition, Transport, Lab, Library, Sports) per class. |
| `Invoice` | Student fee invoice tracking total amount, scholarship discounts, and due date. |
| `Payment` | Transaction log for invoice payments (Method, Transaction ID, Amount, Date). |
| `Scholarship` | Financial aid award (Merit, Need-based, Sports) linked to a student. |
| `ParentChild` | Mapping table establishing guardian-to-student relationships. |

---

## Getting Started

### Prerequisites

Ensure you have the following installed on your machine:
- **Node.js**: `v18.x` or higher
- **npm**: `v9.x` or higher
- **Supabase Account**: A free Supabase PostgreSQL project

### Installation

1. **Clone the repository:**
   ```bash
   git clone https://github.com/deepthi-mahendran/Smart-School.git
   cd Smart-School
   ```

2. **Install project dependencies:**
   ```bash
   npm install
   ```

### Environment Variables

Create a `.env.local` file in the root directory and populate it with your Supabase credentials:

Copy `.env.example` to `.env.local` and fill in the values:

```env
# Session signing secret (required in production, 32+ random characters)
# Generate one with: node -e "console.log(require('crypto').randomBytes(32).toString('hex'))"
AUTH_SECRET="<random-secret>"

# Supabase Client Credentials (used by the Realtime timetable sync)
NEXT_PUBLIC_SUPABASE_URL="https://<your-project-ref>.supabase.co"
NEXT_PUBLIC_SUPABASE_ANON_KEY="<your-supabase-anon-key>"

# Database Connection Strings
# Transaction Pooler (Port 6543) - Required for Prisma runtime queries (pgbouncer enabled)
DATABASE_URL="postgresql://postgres.<project-ref>:<password>@aws-0-<region>.pooler.supabase.com:6543/postgres?sslmode=require&pgbouncer=true"

# Direct Connection (Port 5432) - Required for Prisma schema migrations / db push
DIRECT_URL="postgresql://postgres.<project-ref>:<password>@aws-0-<region>.pooler.supabase.com:5432/postgres?sslmode=require"

# Application URL
NEXT_PUBLIC_APP_URL="http://localhost:3000"
```

> **Important Connection Note:** 
> Always connect `DATABASE_URL` via port **6543** (Transaction Pooler) with `pgbouncer=true`. Using direct port **5432** for web application runtime queries will cause `ConnectionReset` errors with Prisma prepared statements under high concurrency. Port **5432** (`DIRECT_URL`) is strictly reserved for schema pushing (`prisma db push`).

### Database Setup & Seeding

1. **Push the Prisma schema to Supabase:**
   ```bash
   npx prisma db push
   ```

2. **Seed the database with sample production-like data:**
   ```bash
   npm run db:seed
   ```

3. **Launch the development server:**
   ```bash
   npm run dev
   ```

4. Access the web portal at `http://localhost:3000`.

---

## Default Seed Credentials

After running `npm run db:seed`, you can log in using these default credentials:

| Role | Email | Password | Assigned Details |
| :--- | :--- | :--- | :--- |
| **Admin** | `admin@ssms.edu` | `Admin123!` | System Principal / Administrator |
| **Teacher** | `alan.turing@ssms.edu` | `Teacher123!` | Mathematics & Computer Science Faculty |
| **Teacher** | `richard.feynman@ssms.edu` | `Teacher123!` | Physics & Chemistry Faculty |
| **Student** | `alice.johnson@ssms.edu` | `Student123!` | Grade 10-A Student |
| **Parent** | `robert.johnson@ssms.edu` | `Parent123!` | Guardian linked to Alice Johnson |

---

## Project Directory Structure

```
Smart-School/
├── actions/                     # Next.js Server Actions (Type-safe DB mutations & queries)
│   ├── analytics.ts             # Admin dashboard analytics & metric aggregations
│   ├── attendance.ts            # Daily attendance roster, logs, teacher scoping
│   ├── auth.ts                  # Session cookie management (login, logout, profile)
│   ├── classes.ts               # Class registrar management
│   ├── exams.ts                 # Exam creation and retrieval
│   ├── fees.ts                  # Fee structures and student invoice query actions
│   ├── grades.ts                # Mark sheet bulk saving and GPA computation
│   ├── invoices.ts              # Invoice generation, ledger, payment recording
│   ├── scholarships.ts          # Scholarship grants & revocations
│   ├── staff.ts                 # Faculty onboarding and staff roster
│   ├── students.ts              # Atomic student enrollment & bulk promotions
│   └── timetable.ts             # Weekly schedule slot management
├── app/                         # Next.js App Router Structure
│   ├── (auth)/                  # Authentication route group
│   │   └── login/               # Role-aware authentication page
│   └── (dashboard)/             # Authenticated dashboard route group
│       ├── layout.tsx           # Dashboard layout shell injecting nav & headers
│       ├── admin/               # Administrative Management Portal
│       ├── teacher/             # Faculty Portal
│       ├── student/             # Student Portal
│       └── parent/              # Guardian Portal
├── components/                  # Reusable UI & Layout Components
│   ├── layout/                  # Navigation bars, headers, and shell wrappers
│   ├── pdf/                     # PDF templates (@react-pdf/renderer)
│   └── timetable/               # Interactive weekly timetable grid component
├── docs/                        # Project System Documentation & Architectural Specs
│   ├── 01-project-proposal.md   # Project scope and objectives
│   ├── 02-system-design.md      # High-level architecture design
│   ├── 03-er-diagram.md         # Database Entity-Relationship breakdown
│   ├── 04-ui-mockups.md         # UI layout designs & wireframes
│   ├── 07-user-manual.md        # User operational guide
│   └── 08-final-report.md       # Project summary & technical report
├── lib/                         # Utility Libraries & Configuration
│   ├── prisma.ts                # Singleton Prisma Client with HMR safety
│   ├── session.ts               # HMAC-signed session cookie sign/verify helpers
│   ├── utils.ts                 # Helpers (currency formatting, invoice ID generators)
│   └── validations/index.ts     # Zod schemas for form validations
├── prisma/                      # Database Schema & Migrations
│   ├── schema.prisma            # 14 Prisma model definitions & enums
│   ├── schema.sql               # Raw SQL DDL script for Supabase SQL Editor
│   └── seed.ts                  # Data seeder populating test records
├── middleware.ts                # Session verification and role-based route guards
├── .env.example                 # Template for required environment variables
├── package.json                 # Project dependencies & scripts
└── README.md                    # System documentation
```

---

## Server Actions & API Reference

All backend operations are executed using type-safe **Next.js Server Actions**:

| Action Module | Key Exported Functions | Description |
| :--- | :--- | :--- |
| [`actions/auth.ts`](actions/auth.ts) | `loginUser`, `logoutUser`, `getLoggedInUserProfile` | Handles session cookies & user profile fetching. |
| [`actions/analytics.ts`](actions/analytics.ts) | `getDashboardAnalytics` | Aggregates system metrics, charts, & fee percentages. |
| [`actions/attendance.ts`](actions/attendance.ts) | `markAttendance`, `getAttendanceLogs`, `getTeacherAssignedClassesAndSubjects` | Manages attendance rosters & subject access rules. |
| [`actions/classes.ts`](actions/classes.ts) | `createClass`, `getClasses`, `deleteClass` | Manages academic class grade sections. |
| [`actions/students.ts`](actions/students.ts) | `enrollStudent`, `promoteStudents`, `getStudents` | Atomically enrolls students and handles bulk promotions. |
| [`actions/grades.ts`](actions/grades.ts) | `markGrades`, `getExamGrades`, `getReportCardData` | Bulk records grade marks & calculates GPA. |
| [`actions/invoices.ts`](actions/invoices.ts) | `getInvoices`, `generateClassInvoices`, `recordPayment` | Processes class bulk billing & offline payments. |
| [`actions/timetable.ts`](actions/timetable.ts) | `getTimetableForClass`, `createTimetableSlot`, `deleteTimetableSlot` | Configures weekly schedule slots. |

---

## PDF Generation Engine

SSMS features client-side PDF document generation powered by `@react-pdf/renderer`:

1. **Student ID Cards (`IDCardDocument.tsx`)**:
   - Generates official student ID cards formatted for standard CR80 print sizes.
   - Includes school logo branding, student details, QR code embedding, and issue dates.

2. **Academic Report Cards (`ReportCardDocument.tsx`)**:
   - Compiles full semester performance reports into a downloadable PDF.
   - Formats subject-wise test marks, letter grades, attendance percentages, and overall GPA score.

---

## Project Documentation

Additional comprehensive documentation files are available in the [`docs/`](docs) directory:

- [Project Proposal](docs/01-project-proposal.md) - Scope, background, and objectives.
- [System Design Specification](docs/02-system-design.md) - Architecture, module relationships, and workflows.
- [ER Diagram & Data Model](docs/03-er-diagram.md) - Database entity relationships.
- [UI Mockups & Layout Specs](docs/04-ui-mockups.md) - Portal wireframes and component design guide.
- [Operational User Manual](docs/07-user-manual.md) - Step-by-step guide for Admins, Teachers, Students, and Parents.
- [Final Project Report](docs/08-final-report.md) - Project retrospective and summary.

> Note: The document numbers follow the eight course deliverables. Deliverables 05 and 06 are the working code (`app/`, `actions/`, `components/`) and the database script (`prisma/schema.sql`), so they are not separate files in `docs/`.

---

## Module-Based Assessment (Proposal Phase 1)

The system includes the module-based assessment workflow for the reformed curriculum:

- **Setup**: subjects, modules for a class and term, learning outcomes, formative activities and summative scores.
- **Scoring**: teachers tap a rubric level (Beginning, Developing, Achieved, Excellent) on a phone-friendly page, use "Set all" and change only exceptions. Missing work is `PENDING` (never zero); `EXCUSED` removes the activity from the average.
- **Offline**: if the internet drops, entries are stored in IndexedDB on the device and sync later. If two people changed the same score, the system stores both values and asks the user to choose.
- **Calculation**: module grade = formative average × 0.70 + summative score × 0.30. Weights are settings on `/admin/assessment`.
- **Moderation and release**: teacher calculates and submits, the principal/section head approves or returns with a reason, then releases results to students and parents.
- **Early support**: a student is flagged when an outcome stays at Beginning on two or more activities or attendance affects evidence; the teacher records the support given and checks it again.
- **Reports**: class grid of students against outcomes; plain-language progress for students and parents; notices and an audit log.

Status against the project proposal, including open items, is in [docs/09-assessment-implementation.md](docs/09-assessment-implementation.md).

---

## Key Design & Engineering Decisions

1. **Server Actions over REST APIs**: Eliminates API route boilerplate and ensures end-to-end TypeScript type safety directly between server database queries and client UI components.
2. **Subject-Scoped Teacher Permissions**: Teacher access is restricted to their assigned timetable slots to maintain strict data governance across classes and subjects. `middleware.ts` enforces the portal role (`/admin`, `/teacher`, `/student`, `/parent`) on every request.
3. **Transaction Pooler (Port 6543)**: Utilizes Supabase PgBouncer pooler to manage connection limits efficiently without connection drops.
4. **Single User Table Architecture**: Consolidates authentication logic in a single `User` model while delegating role-specific attributes to relational child tables (`Student`, `Staff`, `ParentChild`).

---

## License & Author

**Author**: Deepthi Mahendran  
**Repository**: [github.com/deepthi-mahendran/Smart-School](https://github.com/deepthi-mahendran/Smart-School)  
**License**: Private & Proprietary Software
