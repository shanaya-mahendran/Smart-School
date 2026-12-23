# Smart School Management System — Current System Report

Date: December 2026

Scope: current codebase, test records, local production server, and live Supabase database. No secret values are included in this report.

## 1. Executive summary

The system is a working Next.js 14 school management application with four portals: Admin, Teacher, Student, and Parent. It uses Prisma with Supabase PostgreSQL. The main security hardening, module assessment, versioned timetable, PDF generation, and light/dark theme work are complete.

The current Supabase-backed app runs at **http://127.0.0.1:3100**. The database schema is in sync with Prisma. All 37 public tables have Row Level Security (RLS) enabled. A direct Supabase API probe with the anon key returned no rows for legacy tables and "permission denied" for timetable tables.

The system is ready for demo and pilot use. It is not ready for full production use. The main open items are the 8-role model, password reset and account lifecycle, dependency upgrades, backup and restore drills, and several Phase 2 and Phase 3 features.

## 2. Current deployment and data state

| Item | Current state |
|---|---|
| Application server | `http://127.0.0.1:3100` with the production build in `.next-supabase` |
| Database | Supabase PostgreSQL in `ap-southeast-2` |
| Prisma schema | Synced with `prisma db push` |
| Public tables | 37 tables; RLS enabled on all 37; 0 permissive policies |
| Anon API access | Legacy tables return 0 rows; timetable tables return permission denied |
| Existing data | 7 users, 3 students, 3 staff, 2 classes, 1 week config |
| Empty data areas | 0 subjects, 0 rooms, 0 timetable versions, 0 lessons, 0 settings |
| Demo login | Admin login `admin@school.com` succeeded in a browser and opened the Admin dashboard |
| Seed | Not run on Supabase. Existing rows were kept. The seed deletes existing data. |

The app uses server-side Prisma on the database owner connection. RLS protects the public Supabase API. It does not restrict the server-side Prisma connection.

A separate development server is still running on port 3000. To avoid build file conflict, the production build uses `.next-supabase`. `next.config.mjs` now reads `NEXT_DIST_DIR` for this.

Environment files are not committed. `.env.local` holds the Supabase connection and session secret for the running app.

## 3. Architecture and codebase

- **Framework:** Next.js 14 App Router, React 18, TypeScript.
- **Database:** PostgreSQL on Supabase, Prisma 5.22 client.
- **UI:** Tailwind CSS, Lucide icons, Framer Motion, Recharts.
- **Authentication:** Email and bcrypt password check. Signed HTTP-only session cookie with HMAC-SHA256.
- **Server logic:** Next.js server actions.
- **PDFs:** `@react-pdf/renderer`. Timetable PDFs use Noto Sans Sinhala and Tamil fonts.
- **Optional integration:** Supabase JavaScript client and Realtime package.
- **Size:** 38 pages, 2 PDF API routes, 37 Prisma models, 24 test files.

### Portals and main areas

- **Admin:** Dashboard, students, staff, classes, attendance, exams, grades, fee structure, invoices, scholarships, notices, report cards, module assessment, timetable setup and publishing.
- **Teacher:** Dashboard, attendance, grades, assessment modules and scoring, published timetable.
- **Student:** Dashboard, grades, invoices, notices, progress. The old timetable page redirects to the student dashboard.
- **Parent:** Dashboard, linked child attendance, invoices, notices, progress, report cards.

## 4. Roles and access control

The schema has four roles: `ADMIN`, `TEACHER`, `STUDENT`, and `PARENT`.

Access control is enforced in three places:

1. Route middleware guards page prefixes by role.
2. Server actions call shared helpers in `lib/authz.ts` for role and ownership checks.
3. The database enables RLS on all public tables and has no permissive policies for anon or authenticated API users.

Key rules that are implemented:

- Admin can see all class and teacher timetables.
- A teacher can see only their own published timetable and assigned assessment work.
- Students no longer have timetable access.
- Parent pages use the linked child only. The old first-student fallback was removed.
- Teacher module, class, and score changes are checked against the teacher's assigned classes.
- Offline sync and conflict resolution enforce submission locks and reasons.

Open access-control items:

- Only 4 of the 8 required roles exist.
- Section-head moderation and principal release are not separate roles.
- Who can release after moderation, and whether the moderator can also release, still needs a decision.

## 5. Feature status

| Area | Status | Current behaviour and gaps |
|---|---|---|
| Authentication and sessions | Working | bcrypt hashing, signed HttpOnly cookie, login rate limit, generic login errors, logout clears client storage. No password reset, password change, self-service flow, or MFA. |
| Students, staff, classes | Partial | Enroll, promote, list, onboard, create and delete classes. Some edit and withdraw flows are missing. No parent account or parent-child link screen. |
| Attendance | Partial | Admin and teacher marking, parent view for linked child. No offline attendance. |
| Exams, grades, report cards, ID cards | Working | Internal exams, grades, GPA, PDF report cards, and QR ID cards. Report cards still use the old exam grades, not module assessment results. |
| Finance | Partial | Fee structures, class invoices, payments, scholarships, and parent/student invoice views. No receipt PDFs, donation fee type, or donation tracking. |
| Module-based assessment | Implemented | Modules, outcomes, activities, four-level rubric, 70/30 weights, pending and excused handling, support flags, moderation and release flow, audit logs, teacher scoring, offline queue with conflict records, and student/parent progress. Photo evidence upload is not implemented. Progress by individual skill is limited. |
| Timetable redesign | Implemented | Draft to approved to published workflow, term and version numbers, immutable published snapshot, rule validation, backtracking generator, combined classes, teacher availability, double-period rules, class and teacher PDFs, and legacy import as a draft. The Supabase database currently has no timetable versions or lessons. |
| Notices | Working | In-app notices filtered by role and class. No SMS, email, or push delivery. |
| Theme | Working | Light, dark, and system theme. Saved choice applies on load. |
| Offline and PWA | Partial | IndexedDB scoring queue with sync and conflicts. No service worker or web manifest, so offline reload is not supported. |
| Languages | Partial | Sinhala and Tamil labels for rubric levels and timetable PDF fonts. Main UI, notices, errors, and most PDFs are English only. |
| NEMIS export or integration | Not started | No export format, field mapping, or integration code. |
| Leave, library, certificates, letters | Not started | No models, actions, or pages. |
| Payroll, transport, biometric/NFC, online teaching, national exams | Not started | No code for these Phase 3 areas. |
| Backup and restore | Not started | No backup script, schedule, or tested restore procedure. |

## 6. Timetable redesign details

The timetable uses published lessons as the source of truth.

- Admin creates the week setup, subjects, classes, teachers, rooms, assignments, and availability. Admin then generates and reviews a draft.
- Validation checks teacher and room double booking, availability, required periods, combined classes, and double periods. Double periods must be consecutive and must not cross a break.
- A combined class counts once for the teacher and once for the room.
- The generator uses backtracking with a time limit.
- An incomplete timetable cannot be published.
- Published versions store a JSON snapshot. Published snapshots are immutable. Edits create a new draft version.
- Legacy `Timetable` rows import only as `Term 1 2027`, version 1, `DRAFT`. Unmapped subjects and times are listed as import issues.
- Class and teacher PDF routes require a valid session and role. Teacher access is limited to their own timetable.
- The 12 timetable tables have RLS enabled and all public, anon, and authenticated table privileges revoked.

## 7. Security posture

### Implemented controls

- Server-side authorization on all action files, including legacy actions.
- Shared role and ownership helpers.
- Parent-child ownership checks and removal of the first-student fallback.
- Teacher scope checks for modules and classes.
- Offline sync and conflict changes require a reason after submission and reset affected results.
- Login rate limiting and generic credential errors.
- Session secret minimum length in production.
- Security headers: frame deny, content type nosniff, referrer policy, permissions policy, HSTS.
- `no-store` cache header on protected responses.
- Logout clears local storage and session storage.
- Seed passwords come from environment variables and are not hardcoded.
- No demo credentials are shown on the login page.
- RLS on all public tables; no permissive policies.

### Open security items

| Item | Risk | Status |
|---|---|---|
| Only 4 of 8 roles | Moderation and release separation cannot be enforced fully | Needs schema and workflow decision |
| Password lifecycle | No reset, change, or forced rotation flow | Open |
| Demo accounts in Supabase | Weak demo passwords can remain on the live database | Rotate or remove before production |
| Dependency advisories | Last `npm audit` reported 7 vulnerabilities, including 1 critical | Upgrade plan needed |
| Content Security Policy | No CSP header | Open |
| Backup and restore | No tested recovery procedure | Open |
| Audit coverage | Module assessment and notices are audited; some legacy actions are not fully covered | Open |
| RLS and server connection | Prisma connects as owner and bypasses RLS | Accepted for app access; keep server credentials private |
| Supabase API grants | Legacy tables still grant privileges to anon/authenticated, but RLS blocks rows because no policies exist | Review and minimize grants |

## 8. Verification and tests

Last full automated run before the Supabase cutover:

| Check | Result |
|---|---|
| `npx tsc --noEmit` | Passed |
| `npm run build` | Passed |
| Jest unit and integration tests | 15 suites, 156 tests passed |
| Playwright E2E tests | 20 tests passed: 18 desktop, 2 mobile |
| Local timetable RLS probe | Owner saw rows; non-owner probe role saw 0 rows |

Verification after the Supabase cutover:

- Prisma schema push completed successfully.
- All 37 public tables show RLS enabled.
- Anon REST probes returned 0 rows for legacy tables and permission denied for timetable tables.
- Admin login `admin@school.com` opened the Admin dashboard in a browser.
- Production build into `.next-supabase` passed, including type checking.
- The full Jest and Playwright suites were not re-run after the Supabase cutover.

## 9. Recommended next steps

1. Rotate or remove the demo accounts on Supabase. Create the real admin account and add a password reset and change flow.
2. Decide the 8-role model and who moderates and who releases results. Apply the schema and workflow change.
3. Review `npm audit`, upgrade dependencies in a planned branch, add a Content Security Policy, and re-run all tests.
4. Add the missing timetable and assessment data to Supabase, then test generation, publish, and PDFs on the live database.
5. Create a backup and restore procedure and test a restore.
6. Review Supabase grants and keep RLS deny-by-default.
7. Complete assessment gaps: photo evidence, per-skill progress views, module results on report cards, and configurable rubric or threshold rules if needed.
8. Add offline attendance and PWA support.
9. Implement Phase 1 NEMIS export and the missing Phase 2 features: leave, receipts and donations, certificates and letters, and library.
10. Extend audit logging to all sensitive legacy actions and complete Sinhala and Tamil localization.

## 10. Repository state

- Current branch: `timetable-redesign`.
- Latest commit: `552cc06` — finish light and dark theme toggle.
- Earlier commits: `f5869e4` security hardening and `707518e` timetable redesign.
- Uncommitted changes: user document moves, `.gitignore`, `next.config.mjs`, and `tsconfig.json` changes for the separate `.next-supabase` build directory.
