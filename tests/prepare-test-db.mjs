// Prepares the separate test database: pushes the Prisma schema and seeds invented test data.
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

function run(args, env) {
  const result = spawnSync(process.execPath, args, { env, stdio: "inherit" });
  if (result.status !== 0) {
    process.exit(result.status ?? 1);
  }
}

const testEnv = { ...process.env, ...parseEnvFile(path.resolve(".env.test")) };
if (!testEnv.DATABASE_URL || !testEnv.DATABASE_URL.includes("ssms_test")) {
  console.error("Refusing to prepare tests: DATABASE_URL must point to the ssms_test test database.");
  process.exit(1);
}

run([path.resolve("node_modules/prisma/build/index.js"), "db", "push", "--skip-generate", "--accept-data-loss"], testEnv);
run([path.resolve("tests/test-seed.mjs")], testEnv);
