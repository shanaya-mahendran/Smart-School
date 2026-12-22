import { afterAll, expect, test } from "@playwright/test";
import bcrypt from "bcryptjs";
import { BASE_URL, EMAILS, loginExpect, testPrisma } from "./helpers";

const PARENT_EMPTY = "No child is linked to this parent account yet. Please contact the school office.";
const STUDENT_EMPTY = "No student record is linked to this account yet. Please contact the school office.";

afterAll(async () => {
  await testPrisma.$disconnect();
});

test.describe("item 2: no first-student fallback", () => {
  test("unlinked parent sees an empty state and no child data on every parent page", async ({ page }) => {
    await loginExpect(page, EMAILS.parentUnlinked, "/parent");
    for (const path of ["/parent", "/parent/report-cards", "/parent/attendance", "/parent/invoices"]) {
      await page.goto(`${BASE_URL}${path}`);
      await expect(page.getByText(PARENT_EMPTY)).toBeVisible();
      await expect(page.getByText("Aarav Teststudent")).toHaveCount(0);
      await expect(page.getByText("Alice Johnson")).toHaveCount(0);
      await expect(page.getByText(/Child:/)).toHaveCount(0);
    }
  });

  test("student account without a student profile sees an empty state and no other student's data", async ({ page }) => {
    const email = `item2-empty-student-${Date.now()}@testschool.example`;
    const password = "Item2EmptyPass!234";
    const user = await testPrisma.user.create({
      data: { name: "Item2 Empty Student", email, password: await bcrypt.hash(password, 10), role: "STUDENT" },
    });
    try {
      await loginExpect(page, email, "/student", password);
      for (const path of ["/student", "/student/grades", "/student/invoices"]) {
        await page.goto(`${BASE_URL}${path}`);
        await expect(page.getByText(STUDENT_EMPTY)).toBeVisible();
        await expect(page.getByText("Aarav Teststudent")).toHaveCount(0);
        await expect(page.getByText("Alice Johnson")).toHaveCount(0);
      }
      await page.goto(`${BASE_URL}/student/timetable`);
      await expect(page.getByText("No class is linked to this student account yet. Please contact the school office.")).toBeVisible();
      await expect(page.getByText("Grade 6 - A Test")).toHaveCount(0);
    } finally {
      await testPrisma.user.deleteMany({ where: { id: user.id } });
    }
  });
});
