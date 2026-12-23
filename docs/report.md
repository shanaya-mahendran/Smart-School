# Smart-School Audit Report

Date: 2026-12-21
Scope: local code review and local test run. No production data was touched. No SMS was sent. No code was changed.

## 1. Summary

The project is a Next.js 14 App Router application with Prisma and PostgreSQL. It has a working build and a working local server. The module-based assessment core is implemented and it calculates grades correctly under its own rules. The largest problem is access control: most of the old server actions have no session check, and some student and parent views fall back to the first student in the database. A test confirmed that a signed-in parent can read another child's report-card data by calling a server action directly. The role model has only 4 of the 8 required roles. Several Phase 1 items are partial, and most Phase 2 and all Phase 3 items are not started.

Five most urgent items:

1. **Add authorization to all old server actions and scope student lookups.** A parent account can read another student's records. See Section 4, item C1 and C2.
2. **Remove the unsafe first-student fallback on parent and student pages, and add a proper parent-child link management screen.** See C2 and H4.
3. **Restrict teachers to their own classes and modules.** Any teacher can change or delete any module and score. See H1.
4. **Close the change-control gap in offline sync and conflict resolution.** These paths change scores after submission without a reason and do not return the result to draft. See H2.
5. **Add the missing roles and separate section-head moderation from principal release.** Moderation and release both use the ADMIN role only, and an APPROVE moderation can report success when no row was actually moderated. See H5.

## 2. How to run it, and build/test results

### Setup used for this audit

- Stack: Next.js ^14.2.35, React 18, Prisma ^5.20.0, PostgreSQL, Next server actions, Tailwind, `@react-pdf/renderer`, `bcryptjs`. See `package.json`.
- Local database: portable PostgreSQL 16.6 under `.localdb/` (not committed), port 5433, database `ssms`.
- Environment: `DATABASE_URL` points to the local database. `AUTH_SECRET` is a local random value with 32+ characters. Values are in `.env` and `.env.local` and are not copied here. `lib/session.ts:20-23` throws an error if `AUTH_SECRET` is missing or too short.
- App server: `npm run start -- -p 3000 -H 127.0.0.1`.

### Commands and results

| Check | Result |
|---|---|
| `npx tsc --noEmit` | Exit 0. No type errors. |
| `npm run build` | Exit 0. Compiled successfully. 39 app routes (including `/`, `/_not-found`, `/login`) plus Middleware (27.1 kB). |
| `npm run start -- -p 3000 -H 127.0.0.1` | Server started. `GET /login` returned 200. `GET /admin` without a cookie returned 307 to `/login`. |
| Database check | `pg_isready` on 127.0.0.1:5433 returned "accepting connections". |
| `npm test` | Not available. `package.json:5-11` has only `dev`, `build`, `start`, `lint`, `db:seed`. 0 test or spec files in the repo. No test framework in `package.json`. |
| `npm run lint` | Not run. There is no ESLint config file. `next lint` would ask to create one, which would add a file. |
| Pure grade rule check (ts-node) | Passed. See below. |
| Live server-action check | Passed. See below. |
| Access-control checks | Failed. See below. |

### Pure assessment rule checks (`lib/assessment.ts`, run with ts-node)

- 68 formative + 80 summative: final 71.6, grade B, no flags. This used 25 synthetic formative activities (2 at level 1, 8 at level 2, 10 at level 3, 5 at level 4, which average 68). Normal UI input uses whole rubric levels only (25/50/75/100), so 68 cannot be entered directly.
- Weights 0.60/0.40 with formative 75 and summative 80: final 77.0.
- PENDING entries are excluded, not counted as zero. EXCUSED entries are removed and not counted as missing.
- PENDING + EXCUSED case: formative 75, one missing formative, final 76.5 with flag "1 formative activity(ies) have missing evidence."
- All entries PENDING: final null, flags for missing formative and summative.
- `findOutcomeSupportFlags`: level 1 on the same outcome in 2 activities flags the outcome. Levels [1,2] and a single [1] do not flag it.

### Live assessment calculation (server action + local DB)

A teacher session called `computeModuleResults` through HTTP for the seeded module "Numbers and Algebra". Results in local DB after the call:

| Demo student | Formative | Summative | Final | Grade | Flagged |
|---|---|---|---|---|---|
| Student A (linked child) | 91.7 | 88 | 90.6 | A+ | No |
| Student B (not linked) | 33.3 | 46 | 37.1 | F | Yes |

Student B's flag text: "Outcome LO1: beginning level on 2 activities. Offer support and check again. | Attendance is 50% and affects the evidence available."

This test wrote two `ModuleResult` rows with status DRAFT to the local test database. No other data was changed.

### Access-control checks (using signed cookies from the local AUTH_SECRET)

- Parent cookie, `GET /parent`: 200. `GET /admin`: 307 to `/parent`. Route role guard works.
- No cookie, `GET /admin`: 307 to `/login`.
- Parent cookie, server action `getReportCardData` with Student B's ID (Student B is not linked to this parent): HTTP 200, 2820 bytes, response contained Student B's name and exam data. **This is a verified cross-child data leak.**
- Parent cookie, server action `getChildModuleProgress` with Student B's ID: `{"success":false,"error":"This child is not linked to your account."}`. With the linked Student A's ID: success. The new assessment action scopes data correctly.
- Unauthenticated POST to `/login` with the `getReportCardData` action header returned the login HTML page, not action data. I did not verify unauthenticated action invocation. The legacy actions have no session check in code, so any caller that can invoke them can use them. The parent test above shows that a logged-in user with a lower role can invoke them from a page in their own route prefix.
- Limitation: the browser UI was not clicked through for notices, PDFs, or offline flows. Those items are marked Unverified where they depend on browser behavior.

## 3. Status table

### Phase 1 requirements

| Requirement | Phase | Status | Evidence | What is missing |
|---|---|---|---|---|
| User accounts and roles | 1 | Partial | `actions/auth.ts:8-56`: email + bcrypt password check, signed HttpOnly session cookie. `lib/session.ts`: HMAC-signed token, 24-hour age (`:5`). `middleware.ts:4-36`: route prefix guards. Test: parent on `/admin` redirected to `/parent`. | Only 4 roles in `prisma/schema.prisma:14-18` (ADMIN, TEACHER, STUDENT, PARENT) vs 8 required. No password change, reset, self-service, rate limit, or lockout. Login page has hardcoded demo credentials (`app/(auth)/login/page.tsx:17-36`). No screen to create PARENT accounts or link parent to child (`lib/validations/index.ts:25` allows staff roles TEACHER/ADMIN only; `actions/students.ts:96-102` always creates STUDENT). |
| Student records | 1 | Partial | `prisma/schema.prisma:94-121`: Student model with guardian fields. `actions/students.ts:76-141` enroll in a transaction, `:12-74` promote, `:143-171` list, `:173-191` get by ID. Pages `/admin/students`, `/admin/students/[id]`, `/admin/students/[id]/id-card`. | Actions have no auth check (C1). No update or withdraw screen. PII is returned by `getStudents` to any caller. No parent link management. |
| Staff records | 1 | Partial | `prisma/schema.prisma:124-141`: Staff model. `actions/staff.ts:9-61` onboard with bcrypt hash, `:63-76` list. Page `/admin/staff`. | No auth check (C1). Only create and list; no edit, delete, or deactivate. Role limited to TEACHER or ADMIN. |
| Classes and subjects | 1 | Partial | `actions/classes.ts:6-60`: create/list/delete class. Pages `/admin/classes`, `/admin/timetable`. Subjects: `prisma/schema.prisma:327-336`, `actions/assessment.ts:145-182` create/list, page `/admin/assessment`. | No auth check on class actions (C1). No edit screens. Subject management is only inside the admin assessment page. No UI to assign a class teacher (`classTeacherId` exists in schema `:152`). |
| Attendance | 1 | Partial | `prisma/schema.prisma` Attendance model; `actions/attendance.ts:7-45` mark attendance (upsert per student and date), `:47-244` reads. Pages `/teacher/attendance`, `/admin/attendance`, `/parent/attendance`. | No auth check on actions (C1). No offline attendance code (search for offline/IndexedDB in attendance pages returned 0). Parent page uses the unsafe `getStudents()` fallback (C2). `markAttendance` accepts any student ID list without class ownership check. |
| Modules, outcomes, activities, four-level rubrics | 1 | Done | `prisma/schema.prisma:338-434` (Module, LearningOutcome, Activity, ActivityOutcome, AssessmentEntry). `actions/assessment.ts:200-385` create/delete module, outcome, activity (all require staff). `lib/assessment.ts:19-30` four levels with Sinhala and Tamil labels. Pages `/admin/assessment`, `/teacher/assessment`, module pages. Seeded module existed with 4 activities and 3 outcomes (admin assessment page loaded earlier). | Rubric percentages are fixed at 25/50/75/100 (`lib/assessment.ts:19-30`). No edit for modules, outcomes, or activities (only create and delete). Any teacher can change any class's module (H1). |
| Quick class scoring: set all, comments, photo evidence | 1 | Partial | `app/(dashboard)/teacher/assessment/score/[activityId]/page.tsx`: set-all level buttons (`:100-112`, `:374-386`), per-student rubric or score input, PENDING and EXCUSED buttons (`:435-449`), optional comment field (`:451-459`), offline queue (`:9`, `:225-238`). `saveEntries` validates students belong to the module class (`actions/assessment.ts:476-481`). | No photo evidence: `evidenceUrl` exists only in schema (`prisma/schema.prisma:406`); no upload, camera, storage, or UI code found. Offline scoring UI was not run in a browser (Unverified). |
| Grade = formative x 0.70 + summative x 0.30, configurable weights | 1 | Partial | Formula and rounding in `lib/assessment.ts:71-128`, defaults `:13-14`. Weights stored in Setting table (`prisma/schema.prisma:508-512`), update validated and audited in `actions/assessment.ts:105-141`, UI at `/admin/assessment` (`:160`). Pure test: 68 and 80 gives 71.6. | Formative average comes only from rubric levels mapped to fixed percentages 25/50/75/100 (`lib/assessment.ts:19-30`, `:80-93`). There is no formative raw-mark input. So 68 is not reachable through normal UI; the pure test needed 25 synthetic activities. Grade thresholds are hardcoded (`lib/assessment.ts:37-44`), and pass mark is not configurable. |
| Missing work pending, not zero; excused handled | 1 | Done | `lib/assessment.ts:71-128`: EXCUSED skipped and not counted missing; PENDING or no entry counted as missing, excluded from average, and flagged. Score page has "Not yet" (PENDING) and "Excused" buttons (`app/(dashboard)/teacher/assessment/score/[activityId]/page.tsx:435-449`). Pure tests passed for PENDING, EXCUSED, mixed, and all-pending cases (Section 2). DB compute test gave Student B no zero from missing work. | Note: final score is still computed provisionally from the available component when one component is missing (`lib/assessment.ts:113-123`). This is flagged, but confirm with the school that this is intended. |
| Flags: lowest level on an outcome in 2+ activities, or attendance limits evidence | 1 | Done | `lib/assessment.ts` `findOutcomeSupportFlags`; pure test passed (2 level-1 entries flag; [1,2] and single [1] do not). `actions/assessment.ts:823-945` computes result flags including attendance. Live test: Student B flagged for LO1 on 2 activities and for 50% attendance; Student A not flagged. | Flag text is English only. Threshold for "attendance limits evidence" is in server code and not configurable; I did not find an admin setting for it. |
| Section head moderation, then principal release | 1 | Partial | Result status flow in `prisma/schema.prisma` ResultStatus: DRAFT, SUBMITTED, RETURNED, MODERATED, RELEASED. `actions/assessment.ts:947-975` submit; `:977-1027` moderate; `:1029-1060` release. Release requires all results MODERATED (`:1037-1042`). Audit logs written on submit, moderate, release. | Both moderate and release call `requireAdmin()` (`actions/assessment.ts:979`, `:1031`). There is no section head or principal role. `moderateModule` with APPROVE updates only rows with status SUBMITTED (`:992-1000`); if zero rows match it still returns success "Module approved." (not runtime-tested; code evidence). Moderation/release were not executed live. |
| Changes after submission need reason and are logged | 1 | Partial | `saveEntries` checks for non-DRAFT results and rejects without a reason (`actions/assessment.ts:486-493`); resets changed students to DRAFT (`:561-568`); writes ENTRY_CHANGED and ENTRY_CHANGE_WITH_REASON audit logs (`:541-580`). Score page shows a reason field (`score/[activityId]/page.tsx:461-469`). | Offline sync (`actions/assessment.ts:622-726`) and conflict resolution (`:768-815`) do not require a reason and do not reset ModuleResult to DRAFT or clear release fields. Only updates to an existing entry write ENTRY_CHANGED (`:541-550`); first creation of an entry writes no entry-level audit log. Legacy actions have no audit log. |
| Progress reports by skill | 1 | Partial | Student view `/student/progress` and parent view `/parent/progress` call `getMyModuleProgress` and `getChildModuleProgress` (`actions/assessment.ts:1345-1466`), showing released module grade, score, and plain-language summary (`lib/assessment.ts` `plainLanguageForGrade`). Parent-child link is checked (`actions/assessment.ts:1430-1434`); live test rejected unlinked Student B. Teacher class grid shows latest level per outcome (`actions/assessment.ts:1240-1295`). | Student and parent views show module-level grade only, not per-outcome or per-skill levels or comments. No printed or PDF skills report. No history across terms. |
| NEMIS export | 1 | Not started | No `nemis` match in `app`, `actions`, `lib`, `components`, `middleware.ts`, or `prisma/schema.prisma` (grep count 0). `papaparse` (`package.json:31`) and `xlsx` (`package.json:27`) are dependencies, but no code imports them (import grep count 0). | Whole export feature: field mapping, file format, validation, download screen, tests. |
| Report cards | 1 | Partial | PDF report card exists: `components/pdf/ReportCardDocument.tsx` (printed exam marks, GPA, attendance; grades table at `:153-162`), `components/pdf/PDFDownloadButton.tsx`, pages `/admin/report-cards`, `/parent/report-cards`, `/student/grades`. `getReportCardData` builds data from old Grade records (`actions/grades.ts:59-105`). | Report card does not include module assessment results or outcomes; it uses old exam Grade/GPA. Data action has no auth check and pages have the fallback bug (C1, C2). PDF generation not run in a browser (Unverified). No batch print or school-branding config. |
| Parent notices | 1 | Done | `prisma/schema.prisma:479-491` Notice model with role/class targeting. `actions/notices.ts:19-65` admin create, `:67-86` admin delete, `:88-102` admin list, `:104-142` `getMyNotices` filtered by role and class, all session-checked. Pages `/admin/notices`, `/parent/notices`, `/student/notices`, `components/notices/NoticeBoard.tsx`. Seed creates one notice. | In-app notice board only. No SMS, email, or push delivery (no such code found). No read tracking or attachments. UI not viewed in browser. |

### Roles, Phase 2 and Phase 3 requirements

| Requirement | Phase | Status | Evidence | What is missing |
|---|---|---|---|---|
| Eight roles: system administrator, principal/deputy, office staff, section head, class teacher, subject teacher, parent/guardian, student | Roles | Partial | Only 4 values exist in `prisma/schema.prisma:14-18`: ADMIN, TEACHER, STUDENT, PARENT. `middleware.ts:4-9` maps one route prefix per role. Class teacher is a Staff relation only (`prisma/schema.prisma:147-151`), not a role or permission. | 5 of 8 named roles are absent (principal/deputy, office staff, section head, class teacher, subject teacher as distinct roles). No permission mapping for class teacher vs subject teacher. Moderation and release are both ADMIN. |
| Timetable | 2 | Partial | `prisma/schema.prisma:166-180` Timetable model with unique (class, day, start). `actions/timetable.ts:6-103` get/upsert/delete slots, teacher timetable. Pages `/admin/timetable`, `/teacher/timetable`, `/student/timetable`. | No auth checks on timetable actions (C1). No clash detection for teacher double-booking or room clash; only class + day + start unique key (`actions/timetable.ts:22-61`). No edit validation for end time > start time. Admin page has optional Supabase Realtime (`app/(dashboard)/admin/timetable/page.tsx:10-16, 85-103`) that is off without env vars; realtime flow Unverified. |
| Leave | 2 | Not started | No leave model, action, or page found in search of schema, actions, app. | Whole feature: request, approval, balances, records. |
| Fee and donation receipts | 2 | Partial | Fee structures, invoices, payments, scholarships exist: `prisma/schema.prisma` FeeType, Invoice, Payment, Scholarship; `actions/invoices.ts:8-164` list, generate class invoices, record payment, flag overdue; `actions/fees.ts`; pages `/admin/fee-structure`, `/admin/invoices`, `/admin/scholarships`, `/parent/invoices`, `/student/invoices`. | No auth on actions (C1). No DONATION fee type: `prisma/schema.prisma:43-49` has TUITION, TRANSPORT, LAB, LIBRARY, SPORTS only. No receipt PDF or print receipt (search found no receipt document). No donation tracking. |
| Certificates and letters | 2 | Not started | No certificate or letter model, action, or page found. ID card PDF exists (`components/pdf/IDCardDocument.tsx`, route `/admin/students/[id]/id-card`) but that is an ID card, not a certificate or letter. | Whole feature: templates, issue log, numbering, print/PDF. |
| Library | 2 | Not started | No library model or page. Only a fee category value `LIBRARY` exists (`prisma/schema.prisma:47`), which is not a library module. | Whole feature: books, members, issue/return, fines. |
| Payroll | 3 | Not started | No payroll model, action, or page found. | Whole feature. |
| Transport tracking | 3 | Not started | No transport model or tracking code. Only a `TRANSPORT` fee type (`prisma/schema.prisma:44`). | Whole feature. |
| Biometric/NFC | 3 | Not started | No biometric, NFC, or device integration code found. QR code package is used for ID cards only. | Whole feature. |
| Online teaching | 3 | Not started | No online class, video, or meeting code found. | Whole feature. |
| National exams | 3 | Not started | Old `Exam`/`Grade` models exist for internal school exams (types QUIZ, MID_TERM, FINAL: `prisma/schema.prisma:37-41`, `actions/exams.ts:6-70`). There is no national exam result code. | National exam import, results, and reporting. Note: the old exam module is a separate school exam feature, not national exams. |
| Direct NEMIS integration | 3 | Not started | No NEMIS code or integration found (grep count 0). | Whole integration; NEMIS export in Phase 1 is also missing. |

### Quality requirements

| Requirement | Phase | Status | Evidence | What is missing |
|---|---|---|---|---|
| Offline attendance and scoring, safe sync and conflict handling | Quality | Partial | Scoring offline queue: `lib/offlineQueue.ts` IndexedDB store `ssms-offline`; score page imports it (`app/(dashboard)/teacher/assessment/score/[activityId]/page.tsx:9`), queues when `navigator.onLine` is false (`:225-238`), auto-syncs on online (`:187-192`), conflict records in `prisma/schema.prisma` AssessmentConflict and `actions/assessment.ts:622-726, 768-815`. | No offline attendance (search of attendance pages for offline/IndexedDB returned 0). No service worker or web app manifest (`public/` does not exist), so the page cannot load or queue after a reload while offline. Sync and conflict resolution skip the post-submission reason rule and do not reset results to DRAFT (H2). Conflict check depends on `knownUpdatedAt` being present (`actions/assessment.ts:679-681`). Browser offline flow not run (Unverified). |
| Sinhala, Tamil and English | Quality | Partial | Sinhala and Tamil labels exist only for rubric level names in `lib/assessment.ts:19-22`. | UI, validation messages, notices, PDFs, and error messages are English only. No language switcher and no i18n library or translation files found. `app/layout` HTML lang is "en" (seen in server response). |
| Works on low-cost Android phones | Quality | Unverified | Build output shows large first-load JS on PDF pages: 523 kB (report cards), 524 kB (parent/student home), 531 kB (ID card), plus 27.1 kB middleware; no device or network test was done. | No real device, browser emulator, or throttled-network test. No PWA/service worker (see offline row). Needs testing on low-end Android and slow network. |
| Role-based access | Quality | Broken | Route guards work: no cookie `/admin` 307 to `/login`; parent `/admin` 307 to `/parent`; parent `/parent` 200. New actions `actions/assessment.ts` and `actions/notices.ts` and `actions/auth.ts` check session. But 11 legacy action files have no session check (grep for verifySession matched only those 3 files). Verified live: parent called `getReportCardData` for unlinked Student B and received data. | Server-action authorization is missing in actions/analytics.ts, attendance.ts, classes.ts, exams.ts, fees.ts, grades.ts, invoices.ts, scholarships.ts, staff.ts, students.ts, timetable.ts. No ownership/class scope in assessment staff actions (any TEACHER can act on any class). Parent/student page fallback uses first student (C2). Auth checks also absent on student/parent lookups in new pages (they call old actions). |
| Encryption and password hashing | Quality | Partial | Passwords hashed with bcrypt (`actions/auth.ts:27` compare, bcryptjs; `actions/students.ts:82` hash; `actions/staff.ts:11` hash; seed hashes). Session token signed with HMAC-SHA256 (`lib/session.ts:61-70`); cookie is HttpOnly, SameSite=Lax, Secure in production (`actions/auth.ts:44-50`). `AUTH_SECRET` must be 32+ chars (`lib/session.ts:20-23`). | No field-level or at-rest encryption in code. Transport encryption depends on deployment: `prisma/schema.prisma:9` uses `env("DATABASE_URL")`; no TLS enforcement in repo; local test DB runs plain local PostgreSQL. No encryption for evidence/photos because feature is absent. Default account passwords are weak (H3). |
| Audit logs | Quality | Partial | `prisma/schema.prisma:493-506` AuditLog model. `lib/audit.ts` writer. Audit logs written in `actions/assessment.ts` (17+ calls) and `actions/notices.ts` (2 calls); admin assessment page shows latest 60 logs (`app/(dashboard)/admin/assessment/page.tsx:16, 42`). Live compute created no log check; logs shown after? Not visually checked. | No audit logs in the 11 legacy action files (students, staff, classes, grades, attendance, invoices, fees, exams, scholarships, timetable). First creation of an assessment entry is not logged; sync changes are logged only when an existing entry changes (`actions/assessment.ts:708-719`). No audit UI for non-assessment actions. |
| Backups | Quality | Not started | No backup script, workflow, or config found (no `scripts/` or `.github/` folders in glob; no `pg_dump`/backup match in code). `.localdb/` is only a local audit setup, not a backup plan. | Backup schedule, storage location, restore test, retention, access control. |

## 4. Bugs and security problems, ordered by severity

### Critical

**C1. Legacy server actions have no authentication or authorization.**
- Evidence: Only `actions/auth.ts`, `actions/assessment.ts`, and `actions/notices.ts` import `verifySession` (grep result). The other 11 action files do not check a session: `actions/grades.ts:8-118`, `actions/fees.ts:6-87`, `actions/students.ts:12-191`, `actions/attendance.ts:7-244`, `actions/classes.ts:6-100`, `actions/staff.ts:9-76`, `actions/exams.ts:6-70`, `actions/invoices.ts:8-164`, `actions/scholarships.ts:6-70`, `actions/timetable.ts:6-103`, `actions/analytics.ts:5`. Examples: `getReportCardData` (`actions/grades.ts:59`) returns any student's full record; `getStudentInvoices` (`actions/fees.ts:76`) returns any student's invoices; `getStudents` (`actions/students.ts:143`) returns all students with user emails; `markAttendance` (`actions/attendance.ts:7`) writes attendance; `recordPayment` (`actions/invoices.ts:93`) records payments; `createClass`/`deleteClass` (`actions/classes.ts:6, 61`) change classes.
- Runtime proof: a parent session invoked `getReportCardData` with the ID of a student not linked to that parent. Response HTTP 200, 2820 bytes, contained the student's name and exam data.
- Impact: any signed-in user of any role can read and change school records by calling these actions from a page in their own route prefix. Middleware only guards page paths (`middleware.ts:18-36`), not server actions.

**C2. Parent and student pages fall back to the first student in the database.**
- Evidence: `app/(dashboard)/parent/page.tsx:27-34` calls `getStudents()` and uses `res.data[0]` when the user is not a linked PARENT or has no linked children; then calls `getReportCardData` (`:36-39`). Same pattern in `parent/report-cards/page.tsx:21`, `parent/attendance/page.tsx:19`, `parent/invoices/page.tsx:20`, `student/page.tsx:25`, `student/grades/page.tsx:23`, `student/invoices/page.tsx:20`.
- Impact: a PARENT account with no `ParentChild` link, or a non-student account that reaches these pages, shows the first active student's report card, attendance, and invoices. Because there is no UI to create or link parent accounts, such accounts are likely.
- Status: code reading confirms the fallback. I did not create an unlinked parent account to run it (would change test data), so the UI case is not run-tested. The underlying unscoped lookups are proven by C1.

### High

**H1. Teachers have full staff power over every class's modules and scores.**
- Evidence: `requireStaff` allows ADMIN or TEACHER with no class or subject ownership check (`actions/assessment.ts:28-34`). All module, outcome, and activity actions call requireStaff only: `createModule`/`deleteModule` (`:200-248`), `addOutcome`/`deleteOutcome` (`:274-310`), `createActivity`/`deleteActivity` (`:311-385`), `getActivityRoster` (`:387`), `saveEntries` (`:460`), `computeModuleResults` (`:823`), `getModuleResultsForStaff` (`:1063`). `saveEntries` checks only that student IDs are in the activity's class (`:476-481`).
- Impact: any TEACHER can delete or edit another teacher's module, scores, and support notes.

**H2. Offline sync and conflict resolution bypass post-submission change control.**
- Evidence: `saveEntries` requires a reason when results are not DRAFT and resets changed results to DRAFT (`actions/assessment.ts:486-493, 561-568`). `syncOfflineEntries` (`:622-726`) and `resolveConflict` (`:768-815`) upsert entries without a reason check and do not reset `ModuleResult` status or release fields. Conflict creation requires `knownUpdatedAt` to be present and different (`:679-681`).
- Impact: a queued score or conflict choice can change a SUBMITTED, MODERATED, or RELEASED result without a reason and leave the old result status/grade in place. The log entry `OFFLINE_SYNC_CHANGED` is written only when an existing entry changes (`:708-719`).
- Not run-tested; confirmed by code reading.

**H3. Hardcoded demo credentials and default passwords.**
- Evidence: login page fills the email and password fields for all four demo roles (`app/(auth)/login/page.tsx:17-36`). Student enrollment hashes a default password when none is supplied (`actions/students.ts:82`); staff onboarding does the same (`actions/staff.ts:11`); validation allows 6-character passwords (`lib/validations/index.ts:19`). The seed file creates demo accounts with short default passwords (values not copied here).
- Impact: if deployed without changes, anyone reading the client bundle sees working demo credentials. I did not test whether the seed passwords match the login page values.

**H4. No parent account or parent-child link management.**
- Evidence: staff onboarding allows only TEACHER or ADMIN roles (`lib/validations/index.ts:25`); student enrollment always creates role STUDENT (`actions/students.ts:96-102`). The only PARENT account and link come from the seed (`prisma/seed.ts:160-173`).
- Impact: the school cannot create parent logins or link a parent to a child in the app. Combined with C2, unlinked parent accounts see the wrong child's data.

**H5. Moderation and release are not role-separated, and APPROVE can falsely report success.**
- Evidence: `moderateModule` and `releaseModuleResults` both call `requireAdmin()` (`actions/assessment.ts:979, 1031`). The schema has no section-head or principal role (`prisma/schema.prisma:14-18`). APPROVE updates only rows with status SUBMITTED (`:992-1000`); if results are still DRAFT (for example after recalculation) or already MODERATED, the update changes 0 rows but the function returns success "Module approved." (`:1022-1024`).
- Impact: the required workflow "section head moderates, then principal releases" is not enforceable, and approval state can be reported when nothing changed. Not run-tested.

**H6. Recalculation resets released results to DRAFT.**
- Evidence: `computeModuleResults` upserts every student's ModuleResult with `status: "DRAFT"` (`actions/assessment.ts:900-923`) and requires only staff (`:825`). It does not block calculation when results are SUBMITTED, MODERATED, or RELEASED.
- Impact: re-running calculation after release silently pulls results back from parents and resets moderation/release metadata. This conflicts with the change-control rule. Not run-tested; code evidence.

### Medium

**M1. No offline attendance and no service worker.** Scoring uses an IndexedDB queue (`lib/offlineQueue.ts`, score page `:9, 225-238`), but attendance pages have no offline code. `public/` does not exist, so there is no web app manifest or service worker; an offline device cannot reload the scoring page or load the shell while offline. Offline behavior was not run in a browser.

**M2. Rubric mapping limits formative averages.** `LEVEL_PERCENT` maps levels 1-4 to 25/50/75/100 (`lib/assessment.ts:24-30`). The formative average is the mean of those percentages (`:80-93`). The requested example of formative 68 cannot be entered through the UI; it passed only with 25 synthetic activities. Grade cutoffs are hardcoded (`lib/assessment.ts:37-44`), and pass mark is not configurable. Confirm whether this is intended or a requirement mismatch.

**M3. Report cards are still exam-grade based.** `ReportCardDocument` prints `grades.map(...)` with marks and GPA (`components/pdf/ReportCardDocument.tsx:153-162`); `getReportCardData` reads old `Grade`/`Exam` rows (`actions/grades.ts:59-105`). Module results and outcomes are not shown. No test of PDF rendering in a browser.

**M4. Progress views are not by skill.** Student and parent progress pages show only module grade, raw total, and a generic grade sentence (`student/progress/page.tsx:45-59`; `parent/progress/page.tsx:89-103`; `actions/assessment.ts:1345-1466`). No outcome-level breakdown or comments. Teacher `getClassGrid` has per-outcome cells (`actions/assessment.ts:1240-1295`) but it is staff-only.

**M5. Photo evidence is not implemented.** `AssessmentEntry.evidenceUrl` exists (`prisma/schema.prisma:406`) but no code reads or writes it (grep). No upload UI, camera input, file storage, or access control.

**M6. Audit log coverage is narrow.** Only `actions/assessment.ts` and `actions/notices.ts` write audit logs. Legacy actions (students, staff, classes, grades, attendance, invoices, payments, scholarships, timetable) write none. Creating a new assessment entry writes no entry-level log; offline sync logs only updates to existing entries (`actions/assessment.ts:708-719`). `getModuleResultsForStaff` returns placeholder `entryCount: 0` (`actions/assessment.ts:1127`).

**M7. Weak password lifecycle and session controls.** No password change, reset, or forgot-password flow. No login rate limit or lockout. `loginUser` distinguishes "No user found" from "Incorrect password" (`actions/auth.ts:19-30`), which helps account enumeration. Session token lasts 24 hours (`lib/session.ts:5`); logout clears cookie without a server-side revocation list. HTTPS is needed because Secure cookies are set in production (`actions/auth.ts:49`).

**M8. Prisma error text is returned to clients.** Many actions return `error.message` directly (for example `actions/notices.ts:63`, `actions/students.ts:137-140`, `actions/attendance.ts:42-43`), which can expose database details. Login also returns raw error messages (`actions/auth.ts:52`).

### Low

**L1. Trilingual support is only partial.** Only rubric labels are translated (`lib/assessment.ts:19-22`). All other UI strings and notices are English.

**L2. Unused dependencies and optional integration.** `papaparse` (`package.json:31`) and `xlsx` (`package.json:27`) are listed but not imported anywhere. `@supabase/supabase-js` is used only for optional realtime in the admin timetable page (`app/(dashboard)/admin/timetable/page.tsx:10-16`), which stays off without env vars; that path is Unverified.

**L3. Low-cost Android risk.** Build output shows 523-531 kB first-load JS on report-card and ID-card pages, and 200 kB on admin timetable. No phone or throttled-network test was done.

## 5. Code quality and technical debt

- **Two parallel data models.** Old exam/grade/GPA tables (`Exam`, `Grade`, `Attendance`, `Invoice`, etc.) and new module assessment tables both exist. Report cards and parent/student home pages still use the old model, while progress pages use the new one. This causes duplicate logic and inconsistent views.
- **Auth is not central.** Three action files check sessions by hand (`actions/assessment.ts:21-46`, `actions/notices.ts:8-16`, `actions/auth.ts`). The other 11 action files rely only on client-side page usage and page-level middleware. Add one shared guard helper and ownership checks.
- **Duplicate code and placeholder data.** `getStudents` repeated in six parent/student pages; `getModuleResultsForStaff` sets `entryCount: 0`; student/parent progress build similar result objects separately.
- **Validation exists but is not universal.** `lib/validations/index.ts` uses zod for enroll, onboard, attendance, and login (`onboardStaffSchema:16-26`, role limit `:25`), but many actions accept `any` (for example `actions/attendance.ts:7`, `actions/assessment.ts` data objects) and return raw error strings.
- **No automated tests, CI, or lint config.** `package.json:5-11` has no test script; 0 test/spec files; no ESLint config; no `.github/` or `scripts/` directory. The pure assessment rules in `lib/assessment.ts` are easy to unit-test and currently have no test file.
- **Local setup is hidden.** Local run needed manual PostgreSQL setup in `.localdb/` and hand-written `.env`/`.env.local`; no documented migration script or seed verification. `db:seed` exists, but there is no `db:push`/migration npm script.
- **PWA gap.** IndexedDB queue exists without a service worker or manifest, so offline use depends on keeping the tab open.
- **Large client bundles.** Report card and ID card pages load `@react-pdf/renderer` plus framer-motion globally; build sizes 523-531 kB first load on PDF routes. This is a risk for low-cost Android phones.
- **Hardcoded English and demo values.** UI text, error messages, and login defaults are hardcoded in components. Seed data includes demo accounts and a demo module; fine for a test DB, dangerous if seeded into production.
- **Optional Supabase realtime** in `admin/timetable/page.tsx` adds a second backend dependency that is not exercised in the normal local setup.

## 6. Recommended next tasks, in order

| Order | Task | Reason | Size | Dependencies |
|---|---|---|---|---|
| 1 | Add a shared server-action guard and ownership checks to all 11 legacy action files. Scope every `studentId`, `classId`, `examId`, `invoiceId` lookup to the session role and link/class. Remove the first-student fallback in parent/student pages and return an explicit "no child linked" state. | Stops the verified cross-child data leak (C1, C2) and prevents any signed-in user from reading or changing school records. | M | None. |
| 2 | Remove hardcoded login credentials and demo passwords. Force strong passwords or a reset on first login. Add password change, reset, and login rate limiting. | Closes H3 and M7; login page currently exposes working demo credentials. | M | Task 1 (for user management screens). |
| 3 | Fix post-submission change control in `syncOfflineEntries` and `resolveConflict`: require a reason when results are not DRAFT, reset affected results to DRAFT, and clear moderation/release fields. Block recalculation of SUBMITTED/MODERATED/RELEASED results or return them to draft only through the reason flow. Make `moderateModule` fail when no SUBMITTED rows are changed. | Closes H2 and H6; keeps the audit trail and release state trustworthy. | S/M | Task 1 (role checks), and should be done before offline rollout. |
| 4 | Add parent account creation and parent-child linking in admin screens/actions. Apply the same ownership scoping to all parent views. | Closes H4 and makes parent portal usable for real families. | S/M | Task 1. |
| 5 | Extend the role model to cover the 8 required roles or map permissions clearly (especially section head moderation and principal release). Enforce teacher class/module ownership in all assessment actions. | Closes H1 and H5; required role separation does not exist today. | L | Task 1; schema migration and UI updates. |
| 6 | Add offline attendance (same IndexedDB queue pattern as scoring), plus a service worker and web app manifest. Test offline reload, sync, and conflicts on a low-cost Android browser. | Brings offline quality requirement to parity for attendance and makes scoring usable after reload (M1, L3). | M | Task 3 (safe sync). |
| 7 | Complete module assessment gaps: photo evidence upload with storage and access control; student/parent progress by outcome/skill; module result inclusion in report cards; configurable rubric percentage mapping or raw formative marks if required; configurable flag/attendance thresholds if required. | Closes M2, M3, M4, M5 and the difference between the required 68 average and the fixed 25/50/75/100 levels. | L | Task 5; file storage choice for photos. |
| 8 | Implement NEMIS export for the format required by the Ministry (pending answer in Section 8). | Required Phase 1 item that is entirely missing. | M | Confirm export format and fields; module results final. |
| 9 | Add audit logging to legacy actions, entry-creation logs, and audit log viewer for admins; add backup script, schedule, restore test, and retention rules. | Audit and backup requirements are incomplete (M6, Section 3 backups row). | M | Task 1 (actor identity available). |
| 10 | Add tests and CI: unit tests for `lib/assessment.ts`, action authorization tests, and one integration test for compute/moderate/release; add lint config. | No automated tests or lint exist today; the pure assessment rules are ready for unit tests. | M | Tasks 1, 3. |
| 11 | Add full Sinhala/Tamil/English localization for UI, PDFs, notices, validation messages, and dates; add a language switcher. | Quality requirement is partial (rubric labels only). | L | No hard dependency; translation content and review needed. |
| 12 | Finish Phase 2: timetable clash detection (S), leave management (M), receipts and donation fee type (M), certificates and letters (M), library module (L). | Phase 2 should follow security and Phase 1 completion. | S-L | Tasks 1 and 5; each feature needs its own access scope. |

## 7. Good-to-have ideas (separate from required work)

- SMS, email, or WhatsApp notice delivery and read receipts for parents, after choosing a provider and budget. In-app notices already work.
- Batch report card generation and printing, plus per-class PDF export.
- Teacher dashboard showing flagged students and open support notes in one list.
- Import/export helpers for student and staff lists (CSV/Excel); `papaparse` and `xlsx` are already in dependencies.
- Offline read-only cache of timetable, roster, and notices for low-connectivity areas.
- Background sync via service worker so queued scores upload when the browser is closed and reopened.
- Remote encrypted database backups with restore drills and monitoring alerts.
- School branding settings (name, logo, colors) for report cards and notices, replacing the hardcoded school name in `ReportCardDocument`.
- Data retention and consent controls for student photos and evidence.
- Multi-language PDF fonts and layouts for Sinhala and Tamil report cards.
- Parent-teacher meeting or attendance summary exports for term meetings.
- Optional native Android wrapper or PWA install prompt if browser performance on low-cost phones is poor.

## 8. Questions for the team

1. **Section head vs principal:** Should section heads and the principal have separate login accounts and roles, or are these permissions on the current ADMIN account? Who approves moderation, and who releases results?
2. **Formative marks:** Is a formative average like 68 meant to come from raw marks (0-100), or from the four-level rubric? If rubric-only, is 68 an acceptable unreachable value, or should each level map to a configurable percentage or allow marks?
3. **NEMIS export:** What exact format and fields does the Ministry require (CSV, Excel, XML?), and which identifiers (index number, grade, term, subject codes) should be used? Is this needed for Grade 6 only at first?
4. **Languages:** Must the entire UI, PDFs, notices, and errors be available in Sinhala, Tamil, and English at launch? Who supplies and reviews the translations?
5. **Parent onboarding:** How will the school create parent accounts and link siblings/guardians? Is parent self-registration needed, or only office staff creation?
6. **Old exam module:** Should the existing exam/grade/GPA report cards remain alongside module assessment, or be replaced by module-based report cards?
7. **Post-release changes:** Can teachers, section heads, or the principal edit marks after release? Should released results be locked until formally reopened with a reason and audit log?
8. **Deployment and hosting:** Where will this run (school server or cloud/VPS), with what HTTPS and database (local PostgreSQL or Supabase)? Who handles database backups and how often must restore be tested?
9. **Low-cost Android target:** What is the minimum Android version, browser, RAM, and network condition? Is a PWA enough, or is a native app required?
10. **Offline attendance:** Which devices and how many students per class must work offline? When two teachers enter attendance offline, should the system keep the latest write or ask a user to resolve it?
11. **Evidence photos:** Where should photos be stored (local server disk, cloud storage), what size/format limits, and who may view or delete them?
12. **Audit access:** Who can view audit logs, how long must logs be kept, and should legacy actions be covered before any production use?
13. **Fees and donations:** Does "fee and donation receipts" require a printed/PDF receipt number format, and must donations be a separate fee/invoice type with tax or receipt rules?
14. **Phase 2 priority:** Which Phase 2 items (timetable improvements, leave, receipts, certificates/letters, library) are needed for the next school term, in what order?
