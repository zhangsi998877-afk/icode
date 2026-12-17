#!/usr/bin/env node
// Self-test for the "the running service is not the code on disk" guard.
//
// It never touches the running service: it only exercises the decision logic
// of tools/check-stale.mjs against a throw-away copy of the fingerprint file.
import fs from "node:fs";
import path from "node:path";
import os from "node:os";
import { createRequire } from "node:module";
import { fileURLToPath } from "node:url";
import { execFileSync } from "node:child_process";

const here = path.dirname(fileURLToPath(import.meta.url));
const root = path.resolve(path.join(here, ".."));
const require = createRequire(import.meta.url);
const { fingerprint } = require(path.join(root, "app", "build-fingerprint.js"));

const stamp = path.join(root, "app", "data", "supervisor.build");
const backup = fs.existsSync(stamp) ? fs.readFileSync(stamp) : null;

function decide() {
  return execFileSync(process.execPath, [path.join(root, "tools", "check-stale.mjs"), root], {
    encoding: "utf8",
    windowsHide: true,
  }).trim();
}

let failed = 0;
function check(name, ok, detail) {
  console.log((ok ? "PASS " : "FAIL ") + name + (detail ? "  " + detail : ""));
  if (!ok) failed++;
}

try {
  const current = fingerprint(root);

  fs.writeFileSync(stamp, current + "\n", "utf8");
  check("the running code matches the files on disk -> OK", decide() === "OK", "got " + decide());

  fs.writeFileSync(stamp, "0".repeat(64) + "\n", "utf8");
  check("the code on disk changed -> RESTART", decide() === "RESTART", "got " + decide());

  fs.rmSync(stamp, { force: true });
  check("no fingerprint file -> UNKNOWN (treated as RESTART)", decide() === "UNKNOWN", "got " + decide());

  // The helper must not be fooled by a file that only exists in the old build.
  const missing = fingerprint(path.join(root, "app", "..", "__no_such_dir__"));
  check("a missing runtime file changes the fingerprint", missing !== current);
} finally {
  if (backup) fs.writeFileSync(stamp, backup);
  else fs.rmSync(stamp, { force: true });
}

console.log(failed ? "\n### STALE GUARD: " + failed + " FAILED" : "\n### STALE GUARD: PASS");
process.exit(failed ? 1 : 0);
