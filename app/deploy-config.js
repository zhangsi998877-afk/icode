"use strict";
// Per-machine deployment overrides.
//
// A classroom machine often cannot use the default ports, so the deployment
// root can carry a git-ignored `deploy.local.cmd`:
//
//   set "ICODE_PORT=9080"
//   set "ICODE_IDE_PORT=9081"
//   set "ICODE_HOST=0.0.0.0"
//
// The environment always wins over the file, and the file wins over
// app/config.json. EVERY entry point loads it - the supervisor, the server
// and the IDE mirror - because a launcher that forgot to export the
// variables used to leave the supervisor watching the wrong ports: it probed
// 8080/8081 while the server actually listened on 9090/9091, and it fought
// with whatever else owned the default ports.
const fs = require("node:fs");
const path = require("node:path");

const ROOT = path.join(__dirname, "..");
const LOCAL_FILE = path.join(ROOT, "deploy.local.cmd");

// Only the three documented keys are honoured; anything else in the file is
// ignored so a stray line can never change the process behaviour.
const KEYS = ["ICODE_PORT", "ICODE_IDE_PORT", "ICODE_HOST"];

function readLocalOverrides(file) {
  const out = {};
  let text = "";
  try { text = fs.readFileSync(file || LOCAL_FILE, "utf8"); } catch { return out; }
  for (const line of text.split(/\r?\n/)) {
    const m = line.match(/^\s*set\s+"?(ICODE_(?:PORT|IDE_PORT|HOST))=(.*?)"?\s*$/i);
    if (!m) continue;
    const key = m[1].toUpperCase();
    if (KEYS.indexOf(key) < 0) continue;
    out[key] = m[2].trim();
  }
  return out;
}

// config: the parsed app/config.json. env: usually process.env.
function applyToConfig(config, env) {
  const local = readLocalOverrides();
  const pick = (key) => {
    const fromEnv = env ? env[key] : undefined;
    if (fromEnv !== undefined && fromEnv !== null && String(fromEnv) !== "") return String(fromEnv);
    return local[key];
  };
  const port = Number(pick("ICODE_PORT"));
  if (port > 0 && port < 65536) config.port = port;
  const idePort = Number(pick("ICODE_IDE_PORT"));
  if (idePort > 0 && idePort < 65536) config.ide = Object.assign({}, config.ide, { port: idePort });
  const host = pick("ICODE_HOST");
  if (host) config.host = host;
  return config;
}

module.exports = { applyToConfig, readLocalOverrides, LOCAL_FILE, ROOT };
