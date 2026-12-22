import { afterAll, expect, test } from "@playwright/test";
import { BASE_URL, EMAILS, loginExpect, testPrisma } from "./helpers";

afterAll(async () => {
  await testPrisma.$disconnect();
});

test.describe("phone-sized screen (393 x 851)", () => {
  test("teacher can sign in and open the scoring page on a phone-sized screen", async ({ page }) => {
    await loginExpect(page, EMAILS.teacherB, "/teacher");
    await page.goto(`${BASE_URL}/teacher/assessment/score/act-mobile-form`);
    await expect(page.getByRole("heading", { name: "Test Mobile Formative" })).toBeVisible();
    await expect(page.getByText("Devika Teststudent")).toBeVisible();
    await expect(page.getByRole("button", { name: /Save scores/ })).toBeVisible();
  });

  test("main content area has a usable width on a phone-sized screen", async ({ page }) => {
    // Expected usable layout. Current fixed 256px sidebar leaves about 137px for main content on a 393px screen.
    await loginExpect(page, EMAILS.teacherB, "/teacher");
    await page.goto(`${BASE_URL}/teacher/assessment/score/act-mobile-form`);
    await expect(page.getByRole("heading", { name: "Test Mobile Formative" })).toBeVisible();
    const mainBox = await page.locator("main").boundingBox();
    expect(mainBox?.width ?? 0).toBeGreaterThanOrEqual(300);
  });
});
