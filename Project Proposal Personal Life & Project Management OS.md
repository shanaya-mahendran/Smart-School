# Project Proposal: Personal Life & Project Management OS

Working title: LifeOS · December 21, 2026 · Draft for review

## Executive summary

LifeOS is a single digital workspace where a person can manage goals, projects, time, habits, health, money, learning and everyday life. It takes inspiration from Glowly Plan and adds a more powerful structure: the areas of life are connected, so a goal can drive a project, a project can produce tasks, and those tasks can appear on today’s schedule.

We propose building it in phases, starting with a focused core of planning, tasks, goals, projects and habits, then expanding once real users show that the core works.

## The problem

People often split their lives across a calendar, a to-do app, a notes app, a habit tracker, a budgeting tool and spreadsheets. This creates three problems:

- Daily work loses its link to long-term ambitions.
- The same information is entered and maintained in several places.
- No single view shows whether life as a whole is on track.

## Vision and objectives

The vision is one calm place that answers two questions: what should I do today, and am I moving toward the life I want?

- Let a new user plan their first day within five minutes.
- Connect daily actions to goals and projects.
- Make progress visible without manual reporting.
- Let users turn on only the areas they need.
- Protect sensitive personal, health and financial information.

## Target users

| User | Main need |
| --- | --- |
| Students | Courses, assignments, exams and study routines |
| Early-career professionals | Tasks, career goals, finances and habits |
| Freelancers and builders | Projects, deadlines, budgets and time |
| Self-development enthusiasts | Habits, journaling, vision and reflection |

Students and early-career professionals are the suggested launch audience. This should be confirmed through user interviews.

## Product principles

- **One item, many views.** A task is stored once and can show in the planner, calendar, project board and dashboard.
- **Simple first, powerful later.** Advanced modules stay hidden until switched on.
- **Quick capture.** Any task, note or expense can be added from anywhere in a few taps.
- **Encouragement over guilt.** A missed habit or deadline is easy to reschedule.
- **Private by default.** Users own their data and can export or delete it.

## Navigation

The system has 14 functional areas, grouped into 10 navigation items to avoid a crowded sidebar.

| Navigation | Contains |
| --- | --- |
| Home | Dashboard |
| Plan | Planner, Calendar, Tasks |
| Achieve | Goals, Projects, Vision |
| Build | Habits, Routines, Personal Development |
| Organize | Notes, Journal, Library |
| Wellness | Health, Workouts, Meals |
| Lifestyle | Finance, Travel, Bucket List |
| Learn | Courses, Studies, Skills |
| Insights | Analytics, Reports |
| Settings | Customization, Account |

On mobile, we suggest a bottom bar with Home, Plan, Add, Achieve and More.

## Functional scope

### Home

The dashboard shows today’s schedule, priority and upcoming tasks, active projects, goal progress, habits, deadlines, a calendar preview, a weekly summary, quick notes, a daily quote and reminders. Users can add, remove and reorder these cards.

### Plan

Daily, weekly, monthly and yearly planners; calendar and schedule management; time blocking; tasks and to-do lists; priorities; deadlines; recurring tasks; and reminders.

### Goals

Short-term, long-term, annual and monthly goals across career, academic, financial and personal development. Each goal has milestones, progress tracking and a completion history.

### Projects

Active, upcoming, completed and archived projects with descriptions, objectives, timelines, milestones, task breakdowns, deadlines, team members, documents, notes, budgets, resources, progress and retrospectives.

Each project has its own workspace: Overview, Tasks, Timeline, Kanban board, Calendar, Documents, Notes, Resources, Budget and Activity history.

### Habits and routines

Daily and weekly habits with categories, streaks, completion tracking and statistics. Routines cover morning, evening, study, work, fitness and custom sequences.

### Notes and journal

Notebooks, quick, subject, project and meeting notes, ideas and important information. The journal supports daily entries, weekly and monthly reflections, gratitude, personal thoughts, mood, lessons learned and achievements.

### Personal development

Challenges, skills, confidence, communication, leadership, reading challenges, self-reflection, achievements and progress history.

### Health and wellness

Workout planning, exercise and fitness goals, meal planning, water and sleep tracking, self-care routines, wellness reminders and health appointments. These features are for personal tracking and do not provide medical advice.

### Finance

Income, expenses, transaction history, categories, monthly budgets, savings goals, emergency fund, subscriptions, debts, financial goals and reports. The first version uses manual entry, with no bank connections.

### Learning and education

Learning goals, courses, subjects, study plans, assignments, exams, revision schedules, resources, reading list, bookshelf, certificates, skills and study progress.

### Lifestyle

Bucket list, travel plans and expenses, places to visit, events, shopping lists, wishlist, gifts, important dates and personal library.

### Vision and future

Vision board, annual and five-year vision, dream career and lifestyle, life aspirations, future milestones, personal mission statement and yearly achievements.

### Analytics and reports

Daily, weekly and monthly productivity; yearly performance; goal and project completion rates; habit consistency; time distribution; financial summaries; learning progress and personal growth reports.

### Settings and customization

Profile, themes, dashboard layout, notifications, privacy, data export, backup and restore, calendar integration and account management.

## How the system connects

The connections are what set LifeOS apart from a collection of trackers:

1. A vision statement links to long-term goals.
2. Goals break into milestones and projects.
3. Projects break into tasks.
4. Tasks and habits are scheduled in the planner.
5. Completed work updates progress on the dashboard and in reports.

Shared items are stored once. The bucket list appears in both Vision and Lifestyle, calendar events appear across all modules, and travel and project costs can feed into Finance.

## Release plan

| Phase | Scope | Estimated duration |
| --- | --- | --- |
| 0. Discovery and design | Interviews, wireframes, data model, clickable prototype | 6 weeks |
| 1. Core release | Accounts, dashboard, tasks, planner, calendar, goals, basic projects, habits, quick notes | 16 weeks |
| 2. Depth | Full project workspace, routines, journal, notebooks, learning, basic analytics | 12 weeks |
| 3. Life modules | Finance, health, lifestyle, vision, personal development | 14 weeks |
| 4. Scale | Advanced reports, calendar sync, team collaboration, offline support | 12 weeks |

The total is about 60 weeks. These are planning estimates that assume the team below, and they should be revised after discovery.

## Technical approach

We suggest a responsive web app first, installable on phones, with native mobile apps considered after the core is proven.

| Layer | Suggested choice |
| --- | --- |
| Frontend | React with TypeScript |
| Backend and API | Node.js with TypeScript |
| Database | PostgreSQL |
| File storage | Cloud object storage |
| Notifications | Web push and email |
| Integrations | Google and Outlook calendars |

The data model centers on shared objects such as tasks, events, goals, projects, notes and transactions, linked to one another.

## Privacy and security

Journal, health and financial data need strong protection: encryption in transit and at rest, secure sign-in with optional two-factor authentication, role-based access for shared projects, and full export and account deletion. Sharing a project must never expose other personal areas. Legal requirements depend on launch countries and need professional review.

## Team and budget

The suggested core team is a product lead, a product designer, two or three full-stack developers and a part-time quality tester.

Budget depends on location, rates and whether the team is hired or contracted. It can be estimated as monthly team cost multiplied by about 14 months, plus hosting, tools, legal review and marketing, with a contingency of 15–20%.

## Success measures

Initial targets, to be adjusted after early testing:

| Measure | Target |
| --- | --- |
| New users who create a task and a goal in their first session | 60% |
| Users still active after 30 days | 25% |
| Weekly active users who complete a planned item | 70% |
| Crash-free sessions | 99.5% |

## Risks

| Risk | Response |
| --- | --- |
| Scope grows too large | Hold the core release to its listed scope |
| Users feel overwhelmed | Choose modules during onboarding |
| Users stop returning | Quick capture, gentle reminders and weekly reviews |
| Sensitive data is exposed | Security testing before each major release |
| Crowded market | Compete on connected goals, projects and daily plans |

## Recommendation and next steps

Approve Phase 0 first. It is the smallest commitment and tests the main assumptions before development begins.

1. Interview 10–15 target users.
2. Confirm the launch audience and core scope.
3. Prototype the dashboard, planner and goal-to-task flow.
4. Test the prototype and then set the budget for Phase 1.
