"use strict";
// Fingerprint of the files that make up the running server.
//
// Why this exists: a classroom machine can be "upgraded" by unzipping a new
// release over the old one. If the old service is still running, the launcher
// used to say "the service is already running" and exit, so the classroom kept
// serving the OLD code while everybody believed the upgrade had happened.
// The launcher now compares this fingerprint with the one the running service
// recorded at start-up and restarts the service when the files changed.
//
// The fingerprint is a content hash, not an mtime: unzipping / copying files
// does not reliably change mtimes, so only the bytes are trusted here.
const fs = require("node:fs");
const path = require("node:path");
const crypto = require("node:crypto");

const ROOT = path.resolve(__dirname, "..");

// Every file whose content changes the behaviour of the running server.
// If one of these is edited, the service has to be restarted to pick it up.
const RUNTIME_FILES = [
  "app/start.js",
  "app/ide.js",
  "app/supervisor.js",
  "app/public/local-drafts.js",
  "app/deploy-config.js",
];

function sha256File(file) {
  try {
    return crypto.createHash("sha256").update(fs.readFileSync(file)).digest("hex");
  } catch {
    return "missing";
  }
}

function fingerprint(root) {
  const base = root ? path.resolve(root) : ROOT;
  const parts = RUNTIME_FILES.map((rel) => rel + ":" + sha256File(path.join(base, rel)));
  return crypto.createHash("sha256").update(parts.join("\n")).digest("hex");
}

module.exports = { ROOT, RUNTIME_FILES, fingerprint, sha256File };
