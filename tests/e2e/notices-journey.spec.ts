import { afterAll, expect, test } from "@playwright/test";
import { BASE_URL, EMAILS, loginExpect, testPrisma } from "./helpers";

afterAll(async () => {
  await testPrisma.$disconnect();
});

test.describe("notices journey", () => {
  test("admin publishes a parent/class notice; parent sees it, student does not; admin deletes it with audit logs", async ({
    browser,
    page,
  }) => {
    const title = `E2E Parent Notice ${Date.now()}`;
    const body = "Invented E2E body for parents of Grade 6A.";
    try {
      await loginExpect(page, EMAILS.admin, "/admin");
      await page.goto(`${BASE_URL}/admin/notices`);
      await expect(page.getByRole("heading", { name: /Parent & Student Notices/ })).toBeVisible();

      await page.getByPlaceholder("e.g. Sports day on Friday").fill(title);
      await page.locator("form select").nth(0).selectOption("PARENT");
      await page.locator("form select").nth(1).selectOption({ label: "Grade 6 - A Test" });
      await page.getByPlaceholder("Write the notice here...").fill(body);
      await page.getByRole("button", { name: /Publish notice/ }).click();
      await expect(page.getByRole("heading", { name: title })).toBeVisible();

      const stored = await testPrisma.notice.findFirst({ where: { title } });
      expect(stored).toMatchObject({ audienceRole: "PARENT", classId: "cls-test-6a", body });

      // Parent in class 6A sees it.
      const parentCtx = await browser.newContext({ baseURL: BASE_URL });
      const pp = await parentCtx.newPage();
      try {
        await loginExpect(pp, EMAILS.parentA, "/parent");
        await pp.goto(`${BASE_URL}/parent/notices`);
        await expect(pp.getByRole("heading", { name: title })).toBeVisible();
        await expect(pp.getByText(body, { exact: true })).toBeVisible();
      } finally {
        await parentCtx.close();
      }

      // Student in class 6A does not see a parent-only notice.
      const studentCtx = await browser.newContext({ baseURL: BASE_URL });
      const sp = await studentCtx.newPage();
      try {
        await loginExpect(sp, EMAILS.studentAarav, "/student");
        await sp.goto(`${BASE_URL}/student/notices`);
        await expect(sp.getByRole("heading", { name: "Test Student Class 6A Notice" })).toBeVisible();
        await expect(sp.getByRole("heading", { name: title })).toHaveCount(0);
      } finally {
        await studentCtx.close();
      }

      // Admin deletes the notice.
      page.once("dialog", (dialog) => dialog.accept());
      const row = page.locator("div.p-4").filter({ hasText: title });
      await row.locator('button[title="Delete notice"]').click();
      await expect(page.getByRole("heading", { name: title })).toHaveCount(0);
      expect(await testPrisma.notice.findFirst({ where: { title } })).toBeNull();

      // Audit log shows both notice actions.
      await page.goto(`${BASE_URL}/admin/assessment`);
      await expect(page.getByRole("heading", { name: "Assessment Review & Release" })).toBeVisible();
      await expect(page.getByText("CREATE_NOTICE").first()).toBeVisible();
      await expect(page.getByText("DELETE_NOTICE").first()).toBeVisible();
    } finally {
      await testPrisma.notice.deleteMany({ where: { title } });
    }
  });
});
