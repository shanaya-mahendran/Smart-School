import { defineConfig } from "@playwright/test";
import fs from "node:fs";
import path from "node:path";

function loadTestEnv(): Record<string, string> {
  const text = fs.readFileSync(path.resolve(".env.test"), "utf8");
  const out: Record<string, string> = {};
  for (const line of text.split(/\r?\n/)) {
    const trimmed = line.trim();
    if (!trimmed || trimmed.startsWith("#")) continue;
    const eq = trimmed.indexOf("=");
    if (eq === -1) continue;
    const key = trimmed.slice(0, eq).trim();
    let value = trimmed.slice(eq + 1).trim();
    if ((value.startsWith('"') && value.endsWith('"')) || (value.startsWith("'") && value.endsWith("'"))) {
      value = value.slice(1, -1);
    }
    out[key] = value;
  }
  return out;
}

const testEnv = loadTestEnv();
Object.assign(process.env, testEnv);

const baseURL = "http://localhost:3101";

export default defineConfig({
  testDir: "./tests/e2e",
  fullyParallel: false,
  workers: 1,
  retries: 0,
  timeout: 60_000,
  expect: { timeout: 12_000 },
  reporter: [["list"]],
  use: {
    baseURL,
    screenshot: "only-on-failure",
    trace: "off",
  },
  webServer: {
    command: "node tests/run-test-server.mjs",
    url: `${baseURL}/login`,
    reuseExistingServer: false,
    timeout: 180_000,
  },
  projects: [
    {
      name: "desktop-chrome",
      testIgnore: /mobile\.spec\.ts/,
      use: { channel: "chrome", viewport: { width: 1280, height: 800 } },
    },
    {
      name: "mobile-chrome",
      testMatch: /mobile\.spec\.ts/,
      use: { channel: "chrome", viewport: { width: 393, height: 851 }, isMobile: true, hasTouch: true },
    },
  ],
});
