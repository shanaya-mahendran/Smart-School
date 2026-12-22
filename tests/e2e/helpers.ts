import { PrismaClient } from "@prisma/client";
import { expect, type Page } from "@playwright/test";
import { EMAILS, TEST_PASSWORD } from "../helpers/fixtures";

export const BASE_URL = "http://localhost:3101";
export const testPrisma = new PrismaClient({
  datasources: { db: { url: process.env.DATABASE_URL } },
});

export async function login(page: Page, email: string, password: string = TEST_PASSWORD) {
  await page.goto(`${BASE_URL}/login`);
  await page.locator('input[type="email"]').fill(email);
  await page.locator('input[type="password"]').fill(password);
  await page.locator('button[type="submit"]').click();
}

export async function loginExpect(page: Page, email: string, expectedPath: string, password?: string) {
  await login(page, email, password);
  await expect(page).toHaveURL(new RegExp(`${expectedPath.replace("/", "\\/")}$`));
}

export { EMAILS, TEST_PASSWORD };
