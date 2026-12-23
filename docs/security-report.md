# Security Report

Branch: `security/audit-hardening`
Scope: local code review, static checks, unit/integration/E2E tests, build, type check. No production data, no real messages, no secret values printed.

## 1. Summary of what was tested

- TypeScript type check: passed (`npx tsc --noEmit`, exit 0).
- Production build: passed (`npm run build`, exit 0).
- Unit/integration tests: 13 suites, 146 tests passed (`node tests/run-jest.mjs`).
- E2E tests: 17 desktop + 2 mobile passed (`npx playwright test`).
- Database test preparation: passed (`npm run test:db:prepare`).
- npm audit: 7 vulnerabilities reported (1 critical, 5 high, 1 moderate). No fixes applied.
- Supabase Row Level Security was not tested directly because no live Supabase project or service-role access was used in this pass.

## 2. Issues found and fixed

| ID | Severity | Evidence | Fix | Test result | Status |
|---|---|---|---|---|---|
| C1 | Critical | `report.md`: legacy server actions had no session checks; parent could call `getReportCardData` for another child | Added shared helpers in `lib/authz.ts`; added `requireAdmin/requireStaff/requireStudent/requireParent` and ownership checks to actions in `actions/*.ts`; added tests in `tests/integration/item1-authorization.test.ts` | 10 tests passed | Fixed |
| C2 | Critical | `report.md`: parent/student pages fell back to the first student in the database | Removed first-student fallback; added empty/no-link states; E2E checks in `tests/e2e/unlinked-parent.spec.ts` | 4 E2E tests passed | Fixed |
| H1 | High | `report.md`: teachers could change other classes' modules and scores | Teacher scope checks in `actions/assessment.ts` and `lib/authz.ts` (`canAccessModule`, `canTeacherAccessClass`, `canTeacherAccessSubject`) | 5 tests in `tests/integration/item3-teacher-scope.test.ts` passed | Fixed |
| H2 | High | `report.md`: offline sync changed scores after submission without a reason and did not return results to draft | `syncOfflineEntries` and `saveEntries` enforce permission, submission locks, reason requirement, and audit reset; tests in `tests/integration/offline-sync.test.ts` | 6 tests passed | Fixed |
| H3 | High | `report.md`: hardcoded demo credentials in login, seed, docs | Removed demo credentials from `app/(auth)/login/page.tsx`; seed now requires `SEED_*_PASSWORD`; docs/README updated | Unit tests passed | Fixed |
| H5a | High | `report.md`: moderation and release both restricted only to ADMIN; approve could report success with zero rows | `moderateModule` now fails when zero rows change; release keeps existing role behavior; full role separation not migrated | Assessment workflow tests passed | Partially fixed / Needs decision |
| H6 | Medium | `report.md`: release requires a different administrator than the moderator | Same-actor release block was added and then reverted because the current role model has one ADMIN account; documented as needing a decision | Assessment workflow tests passed | Needs decision |
| A1 | High | Access control audit: not every action checked login, role, ownership on the server | Added authorization checks across `actions/assessment.ts`, `actions/students.ts`, `actions/staff.ts`, `actions/classes.ts`, `actions/attendance.ts`, `actions/fees.ts`, `actions/invoices.ts`, `actions/exams.ts`, `actions/grades.ts`, `actions/timetable.ts`, `actions/notices.ts` | Jest and E2E passed | Fixed |
| A2 | Medium | Access control audit: ID tampering was not tested for all roles | Added integration tests for authorization and teacher scope; E2E role guards checked | Tests passed | Fixed (tested roles in tests) |
| L1 | Medium | Login audit: no rate limiting; verbose auth errors could leak account existence | `actions/auth.ts` adds login rate limiting and generic `Invalid email or password.` message | `tests/integration/auth-login.test.ts` passed | Fixed |
| L2 | Medium | Login audit: production session secret minimum was too low | `lib/session.ts` now requires at least 32 characters in production | `tests/unit/session.test.ts` passed | Fixed |
| L3 | Low | Login audit: logout did not clear cached client data | `components/layout/Sidebar.tsx` clears `localStorage` and `sessionStorage` on logout | E2E passed | Fixed |
| Cfg1 | Medium | Configuration audit: missing security headers and large body limit | `next.config.mjs` adds X-Frame-Options, X-Content-Type-Options, Referrer-Policy, Permissions-Policy, HSTS; server action body limit 2mb | Build passed | Fixed |
| Cfg2 | Medium | Configuration audit: responses could be cached | `middleware.ts` sets `Cache-Control: no-store` for protected responses | `tests/unit/middleware.test.ts` passed | Fixed |
| E1 | Low | Data exposure: server action errors could expose internal details | `fail()` now returns a generic `Something went wrong.` message; auth errors are generic | Tests passed | Partially fixed |
| U1 | Low | Offline sync: reason errors were not surfaced | `saveEntries` returns specific reason-required message for submitted/returned modules | Tests passed | Fixed |

## 3. Issues found but not fixed (Open / Needs decision)

| ID | Severity | Evidence | Status | Notes |
|---|---|---|---|---|
| R1 | High | `report.md`: role model has only 4 of 8 required roles; moderation and release both use ADMIN | Needs decision | Full 8-role separation and moderation/release separation require schema migration and approval |
| S1 | High | Supabase RLS policies were not tested against a live project | Unverified | App uses Prisma with a direct database connection, so database-level RLS is bypassed by the app connection; RLS only helps direct anon-key access |
| S2 | Medium | Supabase anon key is used in the browser for timetable realtime in `app/(dashboard)/admin/timetable/page.tsx` | Open | Confirm the key is the anon/publishable key, not service role; confirm RLS policies on exposed tables/views/functions/buckets |
| D1 | Medium | npm audit: Next.js critical DoS and many advisories; `npm audit fix --force` would install Next 16 (breaking) | Open / Needs decision | Do not apply without testing; plan a controlled dependency upgrade |
| D2 | Medium | npm audit: papaparse, postcss, postcss-selector-parser, source-map-js, xlsx, zod vulnerabilities | Open | Some fixes available via `npm audit fix`; xlsx has no fix; zod upgrade is breaking |
| A3 | Medium | No Content Security Policy header was added | Open | Adding CSP may break Next.js inline scripts; needs a compatibility pass |
| P1 | Medium | Password reset, account creation flows, and role changes need a dedicated review and tests | Open | Basic account creation validates roles; password reset not implemented |
| B1 | Low | Backup and restore procedure was not executed | Unverified | Document and test a backup/restore drill before production |
| Audit1 | Low | Audit logs cover assessment entries; legacy actions and all sensitive changes are not fully covered | Open | Extend audit logging to all sensitive actions |
| Secret1 | Low | `.env.test` contains test-only credentials and is tracked | Open | Acceptable for invented test data; ensure production `.env` is never committed |

## 4. Manual tasks for the operator

1. Rotate any key that may have been exposed; do not print values in chat or commits.
2. Confirm Supabase is configured with RLS on every exposed table, view, function, and storage bucket.
3. Confirm the browser uses only the Supabase anon/publishable key; the service-role key must stay server-side.
4. Decide whether to approve the 8-role schema migration and separate moderation/release accounts.
5. Decide whether to run `npm audit fix` or a planned Next.js upgrade.
6. Create and test a database backup/restore procedure.
7. Review and, if needed, add a Content Security Policy.

## 5. Verification results

| Check | Result |
|---|---|
| `npx tsc --noEmit` | Exit 0 |
| `npm run build` | Exit 0 |
| `node tests/run-jest.mjs` | 13 suites, 146 tests passed |
| `npx playwright test` | 19 tests passed (17 desktop, 2 mobile) |
| `npm run test:db:prepare` | Passed |

## 6. Statement of scope

This report records what was tested and fixed in this pass. It does not describe the application as secure. Untested areas include live Supabase RLS, production deployment settings, backup restore drills, dependency upgrades, and full role separation.
