import { afterAll, expect, test } from "@playwright/test";
import { BASE_URL, EMAILS, loginExpect, testPrisma } from "./helpers";
import { IDS } from "../helpers/fixtures";

afterAll(async () => {
  await testPrisma.$disconnect();
});

test.describe("assessment journey", () => {
  test("teacher sets all to level 3, changes one student to level 4 with a comment, saves and reloads", async ({
    page,
  }) => {
    await loginExpect(page, EMAILS.teacherA, "/teacher");
    await page.goto(`${BASE_URL}/teacher/assessment/score/act-score-form`);
    await expect(page.getByRole("heading", { name: "Test Formative Check" })).toBeVisible();
    await expect(page.getByText("Aarav Teststudent")).toBeVisible();
    await expect(page.getByText("Bhavya Teststudent")).toBeVisible();
    await expect(page.getByText("Chathura Teststudent")).toBeVisible();

    // Set all students to level 3 (Achieved).
    await page.getByRole("button", { name: /^3 Achieved$/ }).first().click();

    // Change Aarav to level 4 (Excellent) with a comment.
    const aarav = page.locator("div.p-4").filter({ hasText: "Aarav Teststudent" });
    await aarav.getByRole("button", { name: /^4 Excellent$/ }).click();
    await aarav.locator('input[placeholder="Short comment (optional)"]').fill("E2E teacher comment");
    await expect(page.getByText("3 unsaved change(s)")).toBeVisible();
    await page.getByRole("button", { name: /Save scores \(3\)/ }).click();

    // Values are saved in the test database.
    await expect
      .poll(async () => {
        const entries = await testPrisma.assessmentEntry.findMany({ where: { activityId: IDS.activityScoreForm } });
        return entries
          .map((e) => `${e.studentId}:${e.status}:${e.level}:${e.comment ?? ""}`)
          .sort();
      })
      .toEqual(
        [
          `${IDS.studentAarav}:SCORED:4:E2E teacher comment`,
          `${IDS.studentBhavya}:SCORED:3:`,
          `${IDS.studentChathura}:SCORED:3:`,
        ].sort()
      );

    await page.reload();
    await expect(page.getByRole("heading", { name: "Test Formative Check" })).toBeVisible();
    const aaravAgain = page.locator("div.p-4").filter({ hasText: "Aarav Teststudent" });
    await expect(aaravAgain.locator('input[placeholder="Short comment (optional)"]')).toHaveValue("E2E teacher comment");
    await expect(aaravAgain.getByRole("button", { name: /^4 Excellent$/ })).toHaveClass(/bg-emerald-600/);
    const bhavyaAgain = page.locator("div.p-4").filter({ hasText: "Bhavya Teststudent" });
    await expect(bhavyaAgain.getByRole("button", { name: /^3 Achieved$/ })).toHaveClass(/bg-sky-600/);
  });

  test("admin approves and releases results; parent and student see them only after release; audit log shows actions", async ({
    browser,
    page,
  }) => {
    // Before release, parent progress has nothing released for Aarav.
    const parentContext = await browser.newContext({ baseURL: BASE_URL });
    const parentPage = await parentContext.newPage();
    await loginExpect(parentPage, EMAILS.parentA, "/parent");
    await parentPage.goto(`${BASE_URL}/parent/progress`);
    await expect(parentPage.getByText("No released module results for Aarav Teststudent yet.")).toBeVisible();
    await expect(parentPage.getByText("Test Fractions Release")).toHaveCount(0);
    await parentContext.close();

    await loginExpect(page, EMAILS.admin, "/admin");
    await page.goto(`${BASE_URL}/admin/assessment`);
    await expect(page.getByRole("heading", { name: "Assessment Review & Release" })).toBeVisible();

    const card = page
      .getByRole("heading", { name: "Test Fractions Release", exact: true })
      .locator("xpath=ancestor::div[contains(@class,'overflow-hidden')][1]");
    await expect(card).toBeVisible();
    await expect(card).toContainText("SUBMITTED: 3");

    await card.getByRole("button", { name: /Approve/ }).click();
    await expect
      .poll(async () => (await testPrisma.moduleResult.findMany({ where: { moduleId: IDS.moduleRelease } })).map((r) => r.status).sort())
      .toEqual(["MODERATED", "MODERATED", "MODERATED"]);
    await expect(card).toContainText("MODERATED: 3");

    page.once("dialog", (dialog) => dialog.accept());
    await card.getByRole("button", { name: /Release/ }).click();
    await expect
      .poll(async () => (await testPrisma.moduleResult.findMany({ where: { moduleId: IDS.moduleRelease } })).map((r) => r.status).sort())
      .toEqual(["RELEASED", "RELEASED", "RELEASED"]);
    await expect(card).toContainText("RELEASED: 3");

    // Audit log shows the moderation and release actions.
    await expect(page.getByText("RELEASE_RESULTS").first()).toBeVisible();
    await expect(page.getByText("MODERATE_APPROVE").first()).toBeVisible();

    // Parent now sees the released result in plain language.
    const parentCtx = await browser.newContext({ baseURL: BASE_URL });
    const pp = await parentCtx.newPage();
    try {
      await loginExpect(pp, EMAILS.parentA, "/parent");
      await pp.goto(`${BASE_URL}/parent/progress`);
      await expect(pp.getByRole("heading", { name: "Test Fractions Release" })).toBeVisible();
      await expect(pp.getByText("Working very well in this module.")).toBeVisible();
      await expect(pp.getByText("A", { exact: true })).toBeVisible();
      await expect(pp.getByText("Score: 85.3 / 100")).toBeVisible();
    } finally {
      await parentCtx.close();
    }

    // Student sees the released result too.
    const studentCtx = await browser.newContext({ baseURL: BASE_URL });
    const sp = await studentCtx.newPage();
    try {
      await loginExpect(sp, EMAILS.studentAarav, "/student");
      await sp.goto(`${BASE_URL}/student/progress`);
      await expect(sp.getByRole("heading", { name: "Test Fractions Release" })).toBeVisible();
      await expect(sp.getByText("Working very well in this module.")).toBeVisible();
      await expect(sp.getByText("Score: 85.3 / 100")).toBeVisible();
    } finally {
      await studentCtx.close();
    }
  });
});
