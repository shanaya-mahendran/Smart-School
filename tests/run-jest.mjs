// Loads .env.test and runs Jest with the separate test database environment.
import fs from "node:fs";
import path from "node:path";
import { spawnSync } from "node:child_process";

function parseEnvFile(file) {
  const text = fs.readFileSync(file, "utf8");
  const out = {};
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

const testEnv = { ...process.env, ...parseEnvFile(path.resolve(".env.test")) };
if (!testEnv.DATABASE_URL?.includes("ssms_test")) {
  console.error("Refusing to run tests: DATABASE_URL must point to the ssms_test test database.");
  process.exit(1);
}

const jestBin = path.resolve("node_modules/jest/bin/jest.js");
const args = process.argv.slice(2);
const result = spawnSync(process.execPath, [jestBin, ...args], {
  env: testEnv,
  stdio: "inherit",
});
process.exit(result.status ?? 1);
