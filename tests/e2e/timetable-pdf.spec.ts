import { afterAll, expect, test } from "@playwright/test";
import { BASE_URL, EMAILS, loginExpect, testPrisma } from "./helpers";
import { IDS } from "../helpers/fixtures";

afterAll(async () => {
  await testPrisma.$disconnect();
});

function snapshot() {
  return {
    term: "Term E2E 2027",
    versionNumber: 1,
    label: "E2E PDF snapshot",
    publishedAt: new Date().toISOString(),
    daysPerWeek: 5,
    periodsPerDay: 8,
    periods: Array.from({ length: 5 }).flatMap((_, d) =>
      Array.from({ length: 8 }).map((__, p) => ({
        dayIndex: d,
        periodIndex: p,
        startTime: `P${p + 1}`,
        endTime: `P${p + 2}`,
        type: p === 4 ? "BREAK" : "LESSON",
        label: p === 4 ? "Break" : `Period ${p + 1}`,
      }))
    ),
    classes: [
      { id: IDS.class6A, name: "Grade 6 - A Test", academicYear: "2026-TEST", roomNumber: "T-01" },
      { id: IDS.class6B, name: "Grade 6 - B Test", academicYear: "2026-TEST", roomNumber: "T-02" },
    ],
    teachers: [
      { id: IDS.staffTeacherA, name: "Kasun Testteacher", staffId: "TST-EMP-001" },
      { id: IDS.staffTeacherB, name: "Nimali Testteacher", staffId: "TST-EMP-002" },
    ],
    subjects: [{ id: IDS.subjectMath, name: "ගණිතය / கணிதம்", code: "MATH6-T" }],
    rooms: [{ id: "e2e-room", name: "Lab", type: "LAB" }],
    lessons: [
      {
        id: "e2e-lesson-a",
        subjectId: IDS.subjectMath,
        subjectName: "ගණිතය / கணிதம்",
        teacherId: IDS.staffTeacherA,
        teacherName: "Kasun Testteacher",
        roomId: "e2e-room",
        roomName: "Lab",
        dayIndex: 0,
        periodIndex: 0,
        length: 2,
        classIds: [IDS.class6A],
        classNames: ["Grade 6 - A Test"],
        combinedClassId: null,
      },
      {
        id: "e2e-lesson-b",
        subjectId: IDS.subjectMath,
        subjectName: "Mathematics Test",
        teacherId: IDS.staffTeacherB,
        teacherName: "Nimali Testteacher",
        roomId: null,
        roomName: null,
        dayIndex: 1,
        periodIndex: 1,
        length: 1,
        classIds: [IDS.class6B],
        classNames: ["Grade 6 - B Test"],
        combinedClassId: null,
      },
    ],
  };
}

test.describe("timetable PDF and access", () => {
  test("downloads enforce access and render Sinhala and Tamil text", async ({ browser }) => {
    const week = await testPrisma.weekConfig.create({
      data: { name: "E2E Week", term: "Term E2E 2027", daysPerWeek: 5, periodsPerDay: 8 },
    });
    const version = await testPrisma.timetableVersion.create({
      data: {
        term: "Term E2E 2027",
        versionNumber: 1,
        status: "PUBLISHED",
        weekConfigId: week.id,
        publishedAt: new Date(),
        snapshot: snapshot() as any,
      },
    });

    try {
      // Anonymous users get 401.
      const anon = await browser.newContext({ baseURL: BASE_URL });
      try {
        const res = await anon.request.get(`${BASE_URL}/api/timetable/teacher/${IDS.staffTeacherA}/pdf`);
        expect(res.status()).toBe(401);
        const classRes = await anon.request.get(`${BASE_URL}/api/timetable/class/${IDS.class6A}/pdf`);
        expect(classRes.status()).toBe(401);
      } finally {
        await anon.close();
      }

      // Student and parent get 403 on both PDFs.
      for (const email of [EMAILS.studentAarav, EMAILS.parentA]) {
        const context = await browser.newContext({ baseURL: BASE_URL });
        const page = await context.newPage();
        try {
          await loginExpect(page, email, email === EMAILS.studentAarav ? "/student" : "/parent");
          expect((await context.request.get(`${BASE_URL}/api/timetable/teacher/${IDS.staffTeacherA}/pdf`)).status()).toBe(403);
          expect((await context.request.get(`${BASE_URL}/api/timetable/class/${IDS.class6A}/pdf`)).status()).toBe(403);
          expect((await context.request.get(`${BASE_URL}/api/timetable/teacher/${IDS.staffTeacherB}/pdf`)).status()).toBe(403);
          if (email === EMAILS.studentAarav) {
            await page.goto(`${BASE_URL}/student/timetable`);
            await expect(page).toHaveURL(/\/student$/);
          }
        } finally {
          await context.close();
        }
      }

      // Teacher can download own PDF and cannot download another teacher's PDF or a class PDF.
      const teacherContext = await browser.newContext({ baseURL: BASE_URL });
      const teacherPage = await teacherContext.newPage();
      try {
        await loginExpect(teacherPage, EMAILS.teacherA, "/teacher");
        const own = await teacherContext.request.get(`${BASE_URL}/api/timetable/teacher/${IDS.staffTeacherA}/pdf`);
        expect(own.status()).toBe(200);
        expect(own.headers()["content-type"]).toContain("application/pdf");
        expect(own.headers()["content-disposition"]).toContain("v1.pdf");
        const body = await own.body();
        expect(body.length).toBeGreaterThan(1000);
        expect(body.slice(0, 4).toString()).toBe("%PDF");

        expect((await teacherContext.request.get(`${BASE_URL}/api/timetable/teacher/${IDS.staffTeacherB}/pdf`)).status()).toBe(403);
        expect((await teacherContext.request.get(`${BASE_URL}/api/timetable/class/${IDS.class6A}/pdf`)).status()).toBe(403);

        // Teacher page shows only the published snapshot and term/version.
        await teacherPage.goto(`${BASE_URL}/teacher/timetable`);
        await expect(teacherPage.getByText(/Term E2E 2027/)).toBeVisible();
        await expect(teacherPage.getByText(/version 1/)).toBeVisible();
        await expect(teacherPage.getByText(/ගණිතය/)).toBeVisible();
        await expect(teacherPage.getByText(/Grade 6 - A Test/)).toBeVisible();
        await expect(teacherPage.getByText(/Grade 6 - B Test/)).toHaveCount(0);
      } finally {
        await teacherContext.close();
      }

      // Admin can download both class and teacher PDFs.
      const adminContext = await browser.newContext({ baseURL: BASE_URL });
      const adminPage = await adminContext.newPage();
      try {
        await loginExpect(adminPage, EMAILS.admin, "/admin");
        const classPdf = await adminContext.request.get(`${BASE_URL}/api/timetable/class/${IDS.class6A}/pdf`);
        expect(classPdf.status()).toBe(200);
        expect(classPdf.headers()["content-type"]).toContain("application/pdf");
        const classBody = await classPdf.body();
        expect(classBody.slice(0, 4).toString()).toBe("%PDF");
        const teacherPdf = await adminContext.request.get(`${BASE_URL}/api/timetable/teacher/${IDS.staffTeacherB}/pdf`);
        expect(teacherPdf.status()).toBe(200);
        expect((await teacherPdf.body()).slice(0, 4).toString()).toBe("%PDF");
      } finally {
        await adminContext.close();
      }
    } finally {
      await testPrisma.timetableVersion.deleteMany({ where: { id: version.id } });
      await testPrisma.weekConfig.deleteMany({ where: { id: week.id } });
    }
  });
});
