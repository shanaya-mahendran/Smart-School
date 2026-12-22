const { spawnSync } = require("node:child_process");
const path = require("node:path");

module.exports = async () => {
  const result = spawnSync(process.execPath, [path.resolve("tests/prepare-test-db.mjs")], {
    stdio: "inherit",
    env: process.env,
  });
  if (result.status !== 0) {
    throw new Error(`Test database preparation failed with status ${result.status}`);
  }
};
