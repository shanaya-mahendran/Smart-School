import { prisma } from "@/lib/prisma";
import { signInAs, signOutTest } from "./session";
import { FIXTURE_USERS, IDS } from "./fixtures";

export { prisma };

export async function actAs(roleKey: keyof typeof FIXTURE_USERS) {
  await signInAs(FIXTURE_USERS[roleKey]);
}

export function actAsNobody() {
  signOutTest();
}

export function uniqueSuffix() {
  return `${Date.now()}-${Math.random().toString(36).slice(2, 8)}`;
}

/** Creates an isolated class with one or more invented students for a test. */
export async function createClassFixture(
  label: string,
  studentNames: string[] = ["Fixture Student One", "Fixture Student Two"],
  opts: { classTeacherId?: string | null } = {}
) {
  const suffix = uniqueSuffix();
  const cls = await prisma.class.create({
    data: {
      name: `Test Class ${label} ${suffix}`,
      academicYear: "2026-TEST-ISOLATED",
      capacity: 20,
      classTeacherId: opts.classTeacherId === undefined ? null : opts.classTeacherId,
    },
  });
  const students: any[] = [];
  for (let i = 0; i < studentNames.length; i++) {
    const user = await prisma.user.create({
      data: {
        name: studentNames[i],
        email: `student-${i}-${suffix}@testschool.example`,
        password: "not-used-in-this-test",
        role: "STUDENT",
      },
    });
    const student = await prisma.student.create({
      data: {
        userId: user.id,
        classId: cls.id,
        dateOfBirth: new Date("2014-05-12"),
        gender: i % 2 === 0 ? "MALE" : "FEMALE",
        guardianName: "Invented Fixture Guardian",
        guardianPhone: "+94-000-000-0000",
      },
      include: { user: true },
    });
    students.push(student);
  }
  return { cls, students };
}

export async function cleanupClass(classId: string) {
  // Deleting the class removes students, entries, results and class data through relations.
  const students = await prisma.student.findMany({ where: { classId }, select: { id: true, userId: true } });
  await prisma.class.deleteMany({ where: { id: classId } });
  for (const s of students) {
    await prisma.user.deleteMany({ where: { id: s.userId } });
  }
}

/** Creates an isolated module with one outcome and activities. */
export async function createModuleFixture(opts: {
  classId: string;
  title: string;
  subjectId?: string;
  createdById?: string;
  outcomes?: Array<{ code: string; description: string }>;
  activities?: Array<{
    title: string;
    type: "FORMATIVE" | "SUMMATIVE";
    maxScore?: number | null;
    outcomeIndexes?: number[];
  }>;
}) {
  let subjectId = opts.subjectId;
  if (!subjectId) {
    const subject = await prisma.subject.create({
      data: {
        name: `Test Subject ${uniqueSuffix()}`,
        code: "TST",
        gradeLevel: 6,
      },
    });
    subjectId = subject.id;
  }
  const mod = await prisma.module.create({
    data: {
      subjectId,
      classId: opts.classId,
      title: opts.title,
      term: "Test Term",
      createdById: opts.createdById ?? IDS.staffTeacherA,
    },
  });
  const outcomes: any[] = [];
  for (let i = 0; i < (opts.outcomes ?? []).length; i++) {
    const o = opts.outcomes![i];
    outcomes.push(
      await prisma.learningOutcome.create({
        data: { moduleId: mod.id, code: o.code, description: o.description, orderIndex: i },
      })
    );
  }
  const activities: any[] = [];
  for (const a of opts.activities ?? []) {
    const activity = await prisma.activity.create({
      data: {
        moduleId: mod.id,
        title: a.title,
        type: a.type,
        activityDate: new Date("2026-09-01"),
        maxScore: a.maxScore ?? null,
        createdById: opts.createdById ?? IDS.staffTeacherA,
        outcomes: {
          create: (a.outcomeIndexes ?? []).map((idx) => ({ outcomeId: outcomes[idx].id })),
        },
      },
    });
    activities.push(activity);
  }
  return { mod, outcomes, activities, subjectId };
}

export async function getAuditLogsFor(entityId: string) {
  return prisma.auditLog.findMany({ where: { entityId }, orderBy: { createdAt: "asc" } });
}
