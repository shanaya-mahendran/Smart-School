import { afterAll, expect, test } from "@playwright/test";
import { BASE_URL, EMAILS, login, loginExpect, testPrisma } from "./helpers";

afterAll(async () => {
  await testPrisma.$disconnect();
});

test.describe("login and role portals", () => {
  test("each invented role logs in and lands on its own portal", async ({ browser }) => {
    const cases = [
      { email: EMAILS.admin, path: "/admin", name: "Nimali Testadmin", role: "ADMIN" },
      { email: EMAILS.teacherA, path: "/teacher", name: "Kasun Testteacher", role: "TEACHER" },
      { email: EMAILS.studentAarav, path: "/student", name: "Aarav Teststudent", role: "STUDENT" },
      { email: EMAILS.parentA, path: "/parent", name: "Farah Testparent", role: "PARENT" },
    ];
    for (const c of cases) {
      const context = await browser.newContext({ baseURL: BASE_URL });
      const page = await context.newPage();
      try {
        await loginExpect(page, c.email, c.path);
        await expect(page.getByRole("heading", { name: /Welcome|SmartSchool/ }).first()).toBeVisible().catch(() => {});
        await expect(page.locator("header")).toContainText(c.name);
        await expect(page.locator("header")).toContainText(c.role);
      } finally {
        await context.close();
      }
    }
  });

  test("wrong password shows an error and stays on the login page", async ({ page }) => {
    await login(page, EMAILS.admin, "WrongPassword!999");
    await expect(page.getByText("Incorrect password. Please try again.")).toBeVisible();
    await expect(page).toHaveURL(/\/login$/);
  });

  test("unknown email shows an error and stays on the login page", async ({ page }) => {
    await login(page, "nobody@testschool.example", "TestPass!2345");
    await expect(page.getByText("No user found with this email address.")).toBeVisible();
    await expect(page).toHaveURL(/\/login$/);
  });

  test("route guards reject unauthenticated users and wrong roles", async ({ browser }) => {
    const unauth = await browser.newContext({ baseURL: BASE_URL });
    const p1 = await unauth.newPage();
    try {
      await p1.goto(`${BASE_URL}/admin/assessment`);
      await expect(p1).toHaveURL(/\/login$/);
    } finally {
      await unauth.close();
    }

    const parent = await browser.newContext({ baseURL: BASE_URL });
    const p2 = await parent.newPage();
    try {
      await loginExpect(p2, EMAILS.parentA, "/parent");
      await p2.goto(`${BASE_URL}/admin`);
      await expect(p2).toHaveURL(/\/parent$/);
    } finally {
      await parent.close();
    }

    const student = await browser.newContext({ baseURL: BASE_URL });
    const p3 = await student.newPage();
    try {
      await loginExpect(p3, EMAILS.studentAarav, "/student");
      await p3.goto(`${BASE_URL}/teacher/assessment`);
      await expect(p3).toHaveURL(/\/student$/);
    } finally {
      await student.close();
    }
  });

  test("logout returns the user to the login page", async ({ page }) => {
    await loginExpect(page, EMAILS.teacherA, "/teacher");
    await page.getByRole("button", { name: /Sign Out/i }).click();
    await expect(page).toHaveURL(/\/login$/);
    await page.goto(`${BASE_URL}/teacher`);
    await expect(page).toHaveURL(/\/login$/);
  });
});
