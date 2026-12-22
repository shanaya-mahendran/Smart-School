# Module-Based Assessment — Implementation Status

This document maps the Project Proposal to the code in this repository. It says what is built, how to use it and what is still open.

## 1. What is built (Proposal Phase 1, assessment side)

| Proposal section | Implemented as | Status |
| --- | --- | --- |
| 9.1 Structure: subjects, modules, outcomes, activities | `Subject`, `Module`, `LearningOutcome`, `Activity`, `ActivityOutcome` models in `prisma/schema.prisma`; setup UI at `/teacher/assessment` and `/teacher/assessment/module/[moduleId]` | Done |
| 9.1 Configurable rubric, weights, pass marks | Four levels (Beginning 25, Developing 50, Achieved 75, Excellent 100) in `lib/assessment.ts`; formative/summative weights stored in `Setting` and editable at `/admin/assessment` | Done (levels are in code; weights are settings) |
| 9.2 Workflow: plan, score, comment, summative, provisional grade, moderation, release | Teacher scoring page `/teacher/assessment/score/[activityId]`, results page `/teacher/assessment/results/[moduleId]`, admin review page `/admin/assessment` | Done |
| 9.2 "Set all" option | "Set all" buttons on the scoring page apply one level to the whole class; the teacher then changes the exceptions | Done |
| 9.2 Photo of work | `evidenceUrl` field exists on `AssessmentEntry`; upload UI is not built | Partial |
| 9.3 Grade calculation: 70% formative + 30% summative | `calculateModuleResult()` in `lib/assessment.ts`; example 68 formative and 80 summative gives 71.6 | Done |
| 9.3 Missing work pending, not zero; excused removes the activity | Entry status `PENDING` / `EXCUSED`; calculation excludes both, only `PENDING` and missing records are flagged | Done |
| 9.3 Changes after submission need a reason and are logged | `saveEntries()` requires a reason when results are not draft; writes `AuditLog`; resets changed results to `DRAFT` | Done |
| 9.4 Early support flags | `findOutcomeSupportFlags()` flags an outcome at level 1 on two or more scored activities; attendance below 80% adds a prompt; support notes with "mark as checked" | Done |
| 9.5 Moderation | Admin can approve, or return with a reason; module is shown as returned to the teacher; flat score patterns (all totals equal) are highlighted; class comparison table and score range shown | Done |
| 9.6 Reports: student/parent plain language, teacher grid, principal completion view | `/student/progress`, `/parent/progress`, class grid on teacher results page, overview and flags at `/admin/assessment` | Done |
| 9.6 NEMIS export | Not built; the format is not known yet (open question 2 in the proposal) | Open |
| 10 Offline use | Scoring page stores unsaved entries in IndexedDB (`lib/offlineQueue.ts`) when offline or when the network fails, and syncs when online | Done for assessment scoring; attendance offline is not built |
| 10 Conflict rule: show both values and ask the user to choose | `syncOfflineEntries()` compares `knownUpdatedAt`; changed values create an `AssessmentConflict`; the user chooses local or server value on the scoring page and the admin page; choice is logged | Done |
| 10 Language: Sinhala, Tamil, English | Rubric level labels include Sinhala and Tamil in `lib/assessment.ts`; the rest of the UI is English only | Partial |
| 10 Accessibility | Level buttons show a number and a word, not colour only; labels and contrast follow the existing theme | Partial |
| 5 Objective 5: attendance and assessment entry work offline | Assessment entry: done. Attendance marking: still needs an offline queue | Partial |
| 7 Users and access | Existing roles: ADMIN (principal, section head, office), TEACHER, STUDENT, PARENT. Separate roles for principal, section head, office staff are not split out | Partial |
| 8 Administration modules | Student/staff records, classes, attendance, timetable, exams/grades, fees, invoices, scholarships, report cards already existed. Parent notices added (`/admin/notices`, `/student/notices`, `/parent/notices`). Audit log added (`AuditLog`, shown at `/admin/assessment`) | Phase 1 mostly done; leave, library, certificates, payroll etc. are Phase 2/3 |
| 12 Data protection | Roles enforced by `middleware.ts`; students see only their own released results; parents only linked children; staff actions require a signed session; audit log on changes; seed uses invented data | Done for the assessment module; consent workflow and retention policy are process items |

## 2. How to try it

1. Seed the database: `npm run db:seed`. This creates a Grade 10-A Mathematics module "Numbers and Algebra" with two students, scores, a support note and a notice.
2. Sign in as a teacher (`alan.turing@ssms.edu` / `Teacher123!`), open **Module Assessment**, open the module and click **Score** on an activity. If you turn off the network in the browser and save, the entries wait in the offline queue and sync when the network returns.
3. Open **Results & flags**, click **Calculate provisional grades**, then **Submit for moderation**.
4. Sign in as admin (`admin@ssms.edu` / `Admin123!`), open **Module Assessment**, click **Approve**, then **Release**.
5. Sign in as the student (`alice.johnson@ssms.edu` / `Student123!`) or parent (`robert.johnson@ssms.edu` / `Parent123!`) and open **My Progress** / **Child Progress** and **Notices**.

## 3. Open items (need decisions or more work)

- Confirm the current School-Based Assessment guidelines and NEMIS import format (proposal section 18).
- Split roles for principal, section head and office staff if the pilot needs separate logins.
- Full Sinhala and Tamil interface text; the current translations cover rubric level names only.
- Offline queue for attendance and photo evidence upload for activities.
- Bilingual printable score sheets for teachers with few devices.
- Attendance/leave, timetable relief, library, certificates, finance receipts and payroll (Phase 2 and 3).
