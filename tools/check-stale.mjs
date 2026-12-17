#!/usr/bin/env node
// Decides whether the running service is still running the code that is on disk.
//
//   node tools/check-stale.mjs [root]
//
// Prints one word on stdout:
//   OK        the running service matches the files on disk
//   RESTART   the files on disk are newer / different -> the service must be
//             restarted, otherwise the classroom keeps using the old code
//   UNKNOWN   there is no way to tell (no fingerprint file, missing helper) ->
//             treated as RESTART by the launcher, which is the safe direction
import { createRequire } from "node:module";
import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";

const here = path.dirname(fileURLToPath(import.meta.url));
const root = path.resolve(process.argv[2] || path.join(here, ".."));
const stamp = path.join(root, "app", "data", "supervisor.build");

function readStamp() {
  try {
    return String(fs.readFileSync(stamp, "utf8")).trim();
  } catch {
    return "";
  }
}

let current = "";
try {
  const require = createRequire(import.meta.url);
  const helper = require(path.join(root, "app", "build-fingerprint.js"));
  current = String(helper.fingerprint(root) || "");
} catch {
  current = "";
}

const running = readStamp();
if (!current || !running) {
  console.log("UNKNOWN");
} else if (current === running) {
  console.log("OK");
} else {
  console.log("RESTART");
}
