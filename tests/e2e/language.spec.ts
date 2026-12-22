import { afterAll, expect, test } from "@playwright/test";
import { BASE_URL, EMAILS, loginExpect, testPrisma } from "./helpers";
import { TRILINGUAL_TEXT } from "../helpers/fixtures";

afterAll(async () => {
  await testPrisma.$disconnect();
});

test.describe("Sinhala, Tamil and English text", () => {
  test("a trilingual notice keeps its Sinhala, Tamil and English text through create and display", async ({
    browser,
    page,
  }) => {
    const title = `${TRILINGUAL_TEXT.title} ${Date.now()}`;
    try {
      await loginExpect(page, EMAILS.admin, "/admin");
      await page.goto(`${BASE_URL}/admin/notices`);
      await page.getByRole("heading", { name: /Parent & Student Notices/ }).waitFor();

      await page.getByPlaceholder("e.g. Sports day on Friday").fill(title);
      await page.locator("form select").nth(0).selectOption("STUDENT");
      await page.locator("form select").nth(1).selectOption({ label: "Grade 6 - A Test" });
      await page.getByPlaceholder("Write the notice here...").fill(TRILINGUAL_TEXT.body);
      await page.getByRole("button", { name: /Publish notice/ }).click();
      await expect(page.getByRole("heading", { name: title })).toBeVisible();
      await expect(page.getByText(TRILINGUAL_TEXT.body, { exact: true })).toBeVisible();

      const stored = await testPrisma.notice.findFirst({ where: { title } });
      expect(stored?.title).toBe(title);
      expect(stored?.body).toBe(TRILINGUAL_TEXT.body);

      const studentCtx = await browser.newContext({ baseURL: BASE_URL });
      const sp = await studentCtx.newPage();
      try {
        await loginExpect(sp, EMAILS.studentAarav, "/student");
        await sp.goto(`${BASE_URL}/student/notices`);
        await expect(sp.getByRole("heading", { name: title })).toBeVisible();
        await expect(sp.getByText(TRILINGUAL_TEXT.body, { exact: true })).toBeVisible();
      } finally {
        await studentCtx.close();
      }
    } finally {
      await testPrisma.notice.deleteMany({ where: { title } });
    }
  });

  test("assessment rubric labels render in English in the current UI", async ({ page }) => {
    await loginExpect(page, EMAILS.teacherA, "/teacher");
    await page.goto(`${BASE_URL}/teacher/assessment/score/act-score-form`);
    await expect(page.getByRole("heading", { name: "Test Formative Check" })).toBeVisible();
    // There is no language selector in the UI; only English labels are displayed.
    await expect(page.getByRole("button", { name: /^3 Achieved$/ }).first()).toBeVisible();
    await expect(page.getByRole("button", { name: /^4 Excellent$/ }).first()).toBeVisible();
  });
});
