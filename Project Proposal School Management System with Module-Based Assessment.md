# Project Proposal: School Management System with Module-Based Assessment

Prepared by: \[Team name and members\] · Supervisor: \[Name\] · December 2026

## 1. Executive summary

We propose a web-based school management system for Sri Lankan schools with two parts: the daily administration a school needs, and a module-based assessment system for the reformed curriculum, starting with Grade 6.

Administration tools are already widely sold. Our contribution is the assessment side: teachers record formative evidence on a phone, even without internet, the system calculates module grades, and it shows early which students need help. We will build it over eight months and pilot it in one or two schools.

## 2. Background

Sri Lanka’s education reforms began with Grade 1 in 2026 and [extend to Grades 2 and 6 in 2027](https://www.dailymirror.lk/breaking-news/Cabinet-approves-continuation-of-education-reforms-for-Grades-2-and-6-in-2027/108-351386). The [July 2025 reform plan](https://srilanka.factcrescendo.com/wp-content/uploads/2025/07/Education-Reforms-Sri-Lanka-PPT-for-20250711-for_250714_183344.pdf) set module grades at 70% formative and 30% summative, with assessment data held in the National Education Management Information System (NEMIS). The weighting must be confirmed against the current School-Based Assessment guidelines.

The government [launched the first phase of NEMIS](https://island.lk/pm-launches-the-first-phase-of-the-national-education-management-information-system/) in June 2026. Our system is designed to work alongside it, not replace it.

## 3. Problem statement

Teachers will need to record many small pieces of evidence for every student in every module. On paper this is slow to record, slow to total, hard to check for fairness and hard to use for helping a struggling child in time. An older [World Bank report](https://documents1.worldbank.org/curated/en/414301468113339340/pdf/803160NWP0P1130Box0379804B00PUBLIC0.pdf) found that proper formative records were rarely maintained in primary schools.

School offices also often need the same student details for registers, reports, fees and parent messages. We will confirm how much of this is re-entered by hand during requirements interviews.

## 4. Existing systems and the gap

| System | Where | Main focus |
| --- | --- | --- |
| PowerSchool | North America | District student information, gradebook, compliance |
| Arbor, Bromcom | United Kingdom | School records, attendance, assessment |
| Compass | Australia | Administration, wellbeing, parent portal |
| Fedena | India | Broad school ERP |
| openSIS, Gibbon | Open source | Adaptable student records and grading |
| [SchoolManager.lk](https://schoolmanager.lk/) | Sri Lanka | Attendance, report cards, fees, staff, parent alerts |
| [School360](https://school360.lk/en/home) | Sri Lanka | Trilingual administration, exams, fees, SMS |
| [RexoCampus](https://www.rexocampus.com/solutions/school-erp-software-sri-lanka) | Sri Lanka | ERP, parent app, payments |
| NEMIS | Government | National teacher and assessment data |

The Sri Lankan product pages we reviewed describe exams and marks but not formative tracking per module. This rests on public information only. We will request product demonstrations before treating the gap as confirmed.

## 5. Objectives

1. Provide one student record used by every part of the school system.
2. Let a teacher score a class of 40 on one activity in under three minutes.
3. Calculate module grades correctly and show how each was reached.
4. List students who are falling behind, by skill, while there is still time to help.
5. Keep attendance and assessment entry working without internet.
6. Protect children’s data in line with the law.

## 6. Scope and priorities

**Phase 1 (must have):** user accounts, student and staff records, classes and subjects, attendance, module-based assessment, report cards, parent notices.

**Phase 2 (should have):** timetable, leave management, fee and donation receipts, certificates and letters, library.

**Phase 3:** payroll, transport tracking, biometric or NFC hardware, online teaching, national examinations and direct integration with NEMIS. We will provide file exports only, unless the Ministry offers an official interface.

## 7. Users and access

| Role | Can do |
| --- | --- |
| System administrator | Set up the school, accounts, academic year and backups |
| Principal and deputy | View school dashboards, approve grades and leave |
| Office staff | Manage admissions, records, letters and receipts |
| Section head | Moderate assessments, monitor classes |
| Class teacher | Attendance, class records, report cards, parent notes |
| Subject teacher | Plan and score module activities for assigned classes |
| Parent or guardian | View their own child’s attendance, progress and notices |
| Student | View own timetable, feedback and results |

Each person sees only what their role and class assignment require.

## 8. Administration requirements

| Module | Key functions |
| --- | --- |
| Admissions and student records | Admission number, guardians, medium, class history, transfers, leaving certificate |
| Staff records | Profile, qualifications, subjects, class assignments |
| Academic structure | Years, terms, grades, parallel classes, subjects, promotion to next year |
| Attendance | Daily student and staff marking, late arrivals, absence alerts, monthly and annual summaries |
| Timetable | Period allocation, teacher clash detection, relief teacher assignment |
| Leave | Application, approval chain, balances, link to relief timetable |
| Communication | Notices, event calendar, SMS and in-app messages |
| Finance | Receipts for permitted fees and donations, payment history, daily summary |
| Documents | Character, attendance and leaving certificates from templates |
| Library | Catalogue, issue, return, overdue list |
| Reports | Enrolment, attendance, achievement and exports to Excel or PDF |
| Audit | Record of who changed what and when |

Finance features depend on school type. Government schools follow Ministry rules on what may be collected, which we will check with each pilot school.

## 9. Module-based assessment system

### 9.1 Structure

Each subject holds modules. Each module has learning outcomes, activities and a rubric. A rubric describes four performance levels, for example beginning, developing, achieved and excellent. Levels, weights and pass marks are settings, so a change in national guidelines needs no new code.

### 9.2 Workflow

1. The section head or teacher sets up the module from the official teacher guide.
2. The teacher plans formative activities and links each to learning outcomes.
3. In class, the teacher taps a level for each student. A “set all” option lets them change only the exceptions.
4. The teacher adds a short comment or a photo of work where useful.
5. The teacher enters the end-of-module summative score.
6. The system calculates a provisional grade and flags missing evidence.
7. The section head reviews and moderates.
8. The principal or delegate releases results to parents.

### 9.3 Grade calculation

Module grade = (formative average × 0.70) + (summative score × 0.30)

For example, a student with a formative average of 68 and a summative score of 80 receives 71.6.

Missing work is marked as pending, not zero. An excused absence removes that activity from the average or allows a replacement. Every change after submission needs a reason and is logged.

### 9.4 Early support

The system flags a student when an outcome stays at the beginning level across two or more activities, or when attendance affects the evidence available. The teacher records the support given and checks the outcome again. These are prompts for a teacher’s judgement and do not label the child.

### 9.5 Moderation

Section heads compare the spread of scores between parallel classes, sample pieces of work and return a module for correction. Unusual patterns, such as every student receiving the same level, are highlighted for review.

### 9.6 Reports

- Students and parents see progress by skill in plain language.
- Teachers see a class grid of students against outcomes.
- Principals see completion status and classes needing support.
- The office can export results in a layout matched to NEMIS once that format is known.

## 10. Non-functional requirements

| Area | Target |
| --- | --- |
| Offline use | Attendance and scoring work offline and sync later without losing entries |
| Language | Sinhala, Tamil and English |
| Devices | Low-cost Android phones and ordinary school computers |
| Speed | Common screens load within three seconds on mobile data |
| Usability | A new teacher can score an activity after 30 minutes of training |
| Reliability | Daily backups, with restoring tested |
| Accessibility | Readable text, strong contrast, not relying on colour alone |

## 11. Technical design

Our proposed stack, adjustable to team skills:

- Frontend: React progressive web app, with IndexedDB for offline storage.
- Backend: Node.js REST API.
- Database: PostgreSQL.
- Messaging: a local SMS gateway.
- Hosting: cloud, with each school’s data kept separate.

Main records: School, User, Student, Guardian, Staff, Class, Enrolment, Attendance, Subject, Module, Outcome, Activity, Rubric, Evidence, ModuleResult, SupportNote and AuditLog.

Sync rule: each offline entry carries an identifier and time. If two people change the same score, the system shows both and asks the user to choose.

## 12. Data protection and security

From 1 January 2027, the [processing rules and controller and processor duties](https://www.dpa.gov.lk/Background) of the Personal Data Protection Act come into operation. Data about children under 16 is [treated as a special category](https://microweb.global/sri-lanka-pdpa-website-compliance/). We are not giving legal advice, and will ask the supervisor or a qualified adviser to confirm our obligations.

- Obtain school approval and guardian consent where required before the pilot.
- Collect only the data each function needs.
- Encrypt data in transit and at rest, and hash passwords.
- Apply role-based access and keep audit logs.
- Use invented data for development and testing.
- Agree how long data is kept and how it is returned or deleted after the pilot.
- Check the rules on transferring data abroad before choosing a hosting region.

## 13. Testing and evaluation

Testing covers calculation rules, permissions, offline sync, all three languages and use by real teachers.

| Measure | Target |
| --- | --- |
| Time to score 40 students | Under three minutes |
| Calculation accuracy | 100% match with hand-checked cases |
| Offline entries lost | None |
| Teacher time per module against paper | At least 30% less |
| System Usability Scale score | 70 or higher |

## 14. Indicative budget

These are planning assumptions, not quotations. Student labour is not costed.

| Item | LKR |
| --- | --- |
| Hosting and domain, eight months | 40,000 |
| SMS for pilot | 15,000 |
| Two test phones | 80,000 |
| Travel to pilot schools | 25,000 |
| Printing and training material | 10,000 |
| Contingency | 25,000 |
| Total | 195,000 |

## 15. Risks

| Risk | Response |
| --- | --- |
| Assessment guidelines differ or change | Confirm early; keep rules configurable |
| NEMIS covers classroom entry | Ask the zonal office in January; refocus on early support and moderation |
| Teachers see it as extra work | Design with them; measure time against paper |
| No approval for a government school | Seek approval early; keep a private school as an alternative |
| Weak internet or few devices | Offline-first design and printable sheets |
| Scope too large | Deliver Phase 1 first |

## 16. Deliverables

Working system, source code, requirements and design documents, test report, user guides in three languages, pilot evaluation and final report.

## 18. Questions to settle before starting

1. What do the current School-Based Assessment guidelines require teachers to record?
2. What will NEMIS ask schools to enter, and does it accept imports?
3. Which schools will pilot, and who gives approval?
4. Are the assumed team, eight-month schedule and budget correct?
