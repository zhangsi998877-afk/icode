"use strict";
/**
 * Durable state helpers shared by the portal backend (app/start.js) and the IDE
 * mirror (app/ide.js).
 *
 * Why this exists
 * ---------------
 * The replica keeps every student's account, per-level progress and per-level
 * editor draft in three small JSON files under app/data. The original
 * implementation wrote them with a plain fs.writeFileSync(), which is *not*
 * atomic: if the process died (or the machine lost power) halfway through the
 * write, the file would be left truncated. The loaders then failed to parse it
 * and silently fell back to an empty/seed state - i.e. every student's account
 * and progress would quietly disappear.
 *
 * writeJsonAtomic() therefore writes to a sibling .tmp file and renames it over
 * the target. rename() is atomic within a volume, so a reader either sees the
 * complete old file or the complete new one, never a half-written one.
 * The previous good copy is kept as <file>.bak and is used as the recovery
 * source if the primary file is ever unreadable.
 */

const fs = require("node:fs");
const path = require("node:path");

/** Read + parse a JSON file, tolerating a missing/corrupt primary and falling back to <file>.bak. */
function readJsonSafe(filePath, fallback) {
  const attempts = [filePath, filePath + ".bak"];
  for (const p of attempts) {
    try {
      if (!fs.existsSync(p)) continue;
      const raw = fs.readFileSync(p, "utf8");
      if (!raw.trim()) continue;
      const parsed = JSON.parse(raw);
      if (parsed && typeof parsed === "object") return { data: parsed, recoveredFrom: p === filePath ? null : p };
    } catch (err) {
      console.warn("[store] unreadable " + p + " (" + (err && err.message) + ") - trying fallback");
    }
  }
  return { data: fallback, recoveredFrom: null };
}

/**
 * Atomically persist a JSON document.
 *   1. write <file>.tmp
 *   2. copy the current <file> to <file>.bak  (last known good)
 *   3. rename <file>.tmp -> <file>            (atomic swap)
 */
function writeJsonAtomic(filePath, value) {
  const dir = path.dirname(filePath);
  fs.mkdirSync(dir, { recursive: true });
  const tmp = filePath + ".tmp";
  const bak = filePath + ".bak";
  const text = typeof value === "string" ? value : JSON.stringify(value, null, 2);
  const fd = fs.openSync(tmp, "w");
  try {
    fs.writeFileSync(fd, text, "utf8");
    fs.fsyncSync(fd);
  } finally {
    fs.closeSync(fd);
  }
  try { if (fs.existsSync(filePath)) fs.copyFileSync(filePath, bak); } catch { /* best effort */ }
  fs.renameSync(tmp, filePath);
}

/**
 * Last line of defence: a stray throw in a request handler must never take the
 * whole classroom offline. Node's default behaviour for an unhandled rejection
 * (Node >= 15) is to terminate the process, which would drop every student's
 * session at once. We log loudly and keep serving.
 */
function installProcessGuards(label) {
  process.on("uncaughtException", (err) => {
    console.error("[" + label + "] UNCAUGHT EXCEPTION (server kept alive):", err && err.stack || err);
  });
  process.on("unhandledRejection", (reason) => {
    console.error("[" + label + "] UNHANDLED REJECTION (server kept alive):", reason && reason.stack || reason);
  });
  process.on("warning", (w) => {
    const name = w && w.name;
    if (name === "MaxListenersExceededWarning") console.error("[" + label + "] " + name + ":", w.message);
  });
}

module.exports = { readJsonSafe, writeJsonAtomic, installProcessGuards };
