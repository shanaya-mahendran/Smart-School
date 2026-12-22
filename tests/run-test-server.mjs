// Starts the built Next.js app on port 3101 against the separate test database.
import fs from "node:fs";
import path from "node:path";
import { spawn, spawnSync } from "node:child_process";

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

const testEnv = {
  ...process.env,
  ...parseEnvFile(path.resolve(".env.test")),
  NODE_ENV: "production",
};
if (!testEnv.DATABASE_URL || !testEnv.DATABASE_URL.includes("ssms_test")) {
  console.error("Refusing to start test server: DATABASE_URL must point to the ssms_test test database.");
  process.exit(1);
}

// Prepare database once, then run the Next server.
const prep = spawnSync(process.execPath, [path.resolve("tests/prepare-test-db.mjs")], {
  env: testEnv,
  stdio: "inherit",
});
if (prep.status !== 0) process.exit(prep.status ?? 1);

const nextBin = path.resolve("node_modules/next/dist/bin/next");
const child = spawn(process.execPath, [nextBin, "start", "-p", "3101", "-H", "127.0.0.1"], {
  env: testEnv,
  stdio: "inherit",
});

child.on("exit", (code, signal) => {
  if (signal) process.kill(process.pid, signal);
  else process.exit(code ?? 0);
});

for (const sig of ["SIGINT", "SIGTERM"]) {
  process.on(sig, () => {
    if (!child.killed) child.kill(sig);
  });
}
