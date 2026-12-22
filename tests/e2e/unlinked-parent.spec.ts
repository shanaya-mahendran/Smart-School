import { afterAll, expect, test } from "@playwright/test";
import { BASE_URL, EMAILS, loginExpect, testPrisma } from "./helpers";

afterAll(async () => {
  await testPrisma.$disconnect();
});

test.describe("parent data scoping", () => {
  test("unlinked parent progress page shows no child data and asks to contact the office", async ({ page }) => {
    await loginExpect(page, EMAILS.parentUnlinked, "/parent");
    await page.goto(`${BASE_URL}/parent/progress`);
    await expect(page.getByText("No child is linked to this parent account yet. Please contact the school office.")).toBeVisible();
    await expect(page.getByText("Aarav Teststudent")).toHaveCount(0);
  });

  test("unlinked parent dashboard must not show another family's child", async ({ page }) => {
    // Expected secure behaviour. Current code falls back to getStudents() and shows the first student.
    await loginExpect(page, EMAILS.parentUnlinked, "/parent");
    await expect(page.getByText("Loading parent portal...")).toHaveCount(0, { timeout: 15000 });
    await expect(page.getByText(/Child:/)).toHaveCount(0);
  });
});
