import { afterAll, chromium, expect, test } from "@playwright/test";
import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import { BASE_URL, EMAILS, login, loginExpect, testPrisma } from "./helpers";
import { IDS } from "../helpers/fixtures";

afterAll(async () => {
  await testPrisma.$disconnect();
});

const launchProfile = (userDataDir: string) =>
  chromium.launchPersistentContext(userDataDir, {
    channel: "chrome",
    headless: true,
    viewport: { width: 1280, height: 800 },
  });

async function queueOfflineEntryAndRestart() {
  // Keep each test independent: start with no server entry for this fixture student.
  await testPrisma.assessmentEntry.deleteMany({
    where: { activityId: IDS.activityOfflineForm, studentId: IDS.studentAarav },
  });
  const userDataDir = fs.mkdtempSync(path.join(os.tmpdir(), "ssms-pw-offline-"));
  let context = await launchProfile(userDataDir);
  let page = context.pages()[0] ?? (await context.newPage());

  await loginExpect(page, EMAILS.teacherA, "/teacher");
  await page.goto(`${BASE_URL}/teacher/assessment/score/act-offline-form`);
  await expect(page.getByRole("heading", { name: "Test Offline Exit Ticket" })).toBeVisible();
  await expect(page.getByText("Aarav Teststudent")).toBeVisible();

  // Go offline and save one score. It is queued in IndexedDB on this device.
  await context.setOffline(true);
  await expect(page.getByText("Offline", { exact: true })).toBeVisible();
  const row = page.locator("div.p-4").filter({ hasText: "Aarav Teststudent" });
  await row.getByRole("button", { name: /^3 Achieved$/ }).click();
  await page.getByRole("button", { name: /Save scores \(1\)/ }).click();
  await expect(page.getByText(/Saved on this device/)).toBeVisible();
  await expect(page.getByRole("button", { name: /Sync 1 waiting/ })).toBeVisible();

  const queuedBeforeRestart = await page.evaluate(async () => {
    const db: IDBDatabase = await new Promise((resolve, reject) => {
      const req = indexedDB.open("ssms-offline", 1);
      req.onsuccess = () => resolve(req.result);
      req.onerror = () => reject(req.error);
    });
    const count: number = await new Promise((resolve) => {
      const tx = db.transaction("pendingEntries", "readonly");
      const req = tx.objectStore("pendingEntries").count();
      req.onsuccess = () => resolve(req.result);
      req.onerror = () => resolve(0);
    });
    db.close();
    return count;
  });
  expect(queuedBeforeRestart).toBeGreaterThanOrEqual(1);

  // Close the browser while the entry is still only on this device. Nothing is in the database yet.
  await context.close();
  expect(
    await testPrisma.assessmentEntry.count({
      where: { activityId: IDS.activityOfflineForm, studentId: IDS.studentAarav },
    })
  ).toBe(0);

  // Reopen the same browser profile.
  context = await launchProfile(userDataDir);
  page = context.pages()[0] ?? (await context.newPage());
  try {
    await page.goto(`${BASE_URL}/teacher/assessment/score/act-offline-form`);
    if (page.url().includes("/login")) {
      await login(page, EMAILS.teacherA);
      await expect(page).toHaveURL(/\/teacher$/);
      await page.goto(`${BASE_URL}/teacher/assessment/score/act-offline-form`);
    }
    await expect(page.getByRole("heading", { name: "Test Offline Exit Ticket" })).toBeVisible();
  } catch (error) {
    await context.close();
    fs.rmSync(userDataDir, { recursive: true, force: true });
    throw error;
  }
  return { context, page, userDataDir };
}

test.describe("offline scoring on a phone or laptop browser", () => {
  test("offline entry survives a browser restart and syncs once without duplicates using Sync", async () => {
    const { context, page, userDataDir } = await queueOfflineEntryAndRestart();
    try {
      // The queue survived the restart and is shown to the user.
      await expect(page.getByRole("button", { name: /Sync 1 waiting/ })).toBeVisible();

      await page.getByRole("button", { name: /Sync 1 waiting/ }).click();
      await expect
        .poll(
          async () =>
            (
              await testPrisma.assessmentEntry.findUnique({
                where: { activityId_studentId: { activityId: IDS.activityOfflineForm, studentId: IDS.studentAarav } },
              })
            )?.level ?? null,
          { timeout: 25_000 }
        )
        .toBe(3);

      await expect(page.getByRole("button", { name: /Sync \d+ waiting/ })).toHaveCount(0, { timeout: 25_000 });

      // Only one row exists. Reloading does not create a duplicate.
      await page.reload();
      await expect(page.getByRole("heading", { name: "Test Offline Exit Ticket" })).toBeVisible();
      await page.waitForTimeout(1500);
      const entries = await testPrisma.assessmentEntry.findMany({
        where: { activityId: IDS.activityOfflineForm, studentId: IDS.studentAarav },
      });
      expect(entries).toHaveLength(1);
      expect(entries[0]).toMatchObject({ status: "SCORED", level: 3 });
    } finally {
      await context.close();
      fs.rmSync(userDataDir, { recursive: true, force: true });
    }
  });

  test("pending entry from a previous session syncs automatically when the page opens online", async () => {
    // Expected behaviour from the UI text: entries "sync when you are back online".
    // Current code leaves the entry waiting until the user clicks Sync after a restart.
    const { context, page, userDataDir } = await queueOfflineEntryAndRestart();
    try {
      await expect(page.getByText("Online", { exact: true })).toBeVisible();
      await page.waitForTimeout(2500);
      const entry = await testPrisma.assessmentEntry.findUnique({
        where: { activityId_studentId: { activityId: IDS.activityOfflineForm, studentId: IDS.studentAarav } },
      });
      expect(entry?.level ?? null).toBe(3);
    } finally {
      await context.close();
      fs.rmSync(userDataDir, { recursive: true, force: true });
    }
  });

  test("a conflicting score shows both values and can keep the server value", async ({ page }) => {
    await loginExpect(page, EMAILS.teacherA, "/teacher");
    await page.goto(`${BASE_URL}/teacher/assessment/score/act-conflict-form`);
    await expect(page.getByRole("heading", { name: "Test Conflict Activity" })).toBeVisible();

    await expect(page.getByText("Two people changed the same score. Choose which value to keep.")).toBeVisible();
    await expect(page.getByText(/This device:.*Level 2 \(Developing\).*On the server:.*Level 3 \(Achieved\)/)).toBeVisible();

    await page.getByRole("button", { name: "Keep current value" }).click();
    await expect(page.getByText("Two people changed the same score. Choose which value to keep.")).toHaveCount(0);
    await expect
      .poll(async () => (await testPrisma.assessmentConflict.findUnique({ where: { id: IDS.conflictAarav } }))?.resolved)
      .toBe(true);
    const conflict = await testPrisma.assessmentConflict.findUnique({ where: { id: IDS.conflictAarav } });
    expect(conflict?.resolvedChoice).toBe("SERVER");
    const entry = await testPrisma.assessmentEntry.findUnique({
      where: { activityId_studentId: { activityId: IDS.activityConflictForm, studentId: IDS.studentAarav } },
    });
    expect(entry?.level).toBe(3);
  });
});
