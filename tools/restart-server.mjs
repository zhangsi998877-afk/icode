import { execSync, spawn } from "node:child_process";
import { openSync, readFileSync } from "node:fs";

const PORT = 8080;
// The IDE alias (see enable-ide-local.cmd) binds a second port; clear it too so a restart
// does not leave a zombie listener behind and fail with EADDRINUSE.
let ALIAS_PORT = 0;
let IDE_PORT = 0;
try {
  const cfg = JSON.parse(readFileSync("D:/kaifa_stu/icode/app/config.json", "utf8"));
  ALIAS_PORT = Number(cfg.ideAlias?.port) || 0;
  IDE_PORT = Number(cfg.ide?.port) || 0;
} catch {}
const APP = "D:/kaifa_stu/icode/app/start.js";
const LOG = "D:\\kaifa_stu\\icode\\evidence\\server.log";
const ERR = "D:\\kaifa_stu\\icode\\evidence\\server.err";

function ownerPids() {
  try {
    const ports = [PORT, ALIAS_PORT, IDE_PORT].filter(Boolean);
    const wanted = ports.map((p) => `:${p}`).join(" ");
    const out = execSync(`netstat -ano -p tcp | findstr "${wanted}"`, { encoding: "utf8" });
    const pids = new Set();
    for (const line of out.split(/\r?\n/)) {
      const m = line.match(/LISTENING\s+(\d+)/i);
      if (m) pids.add(m[1]);
    }
    return [...pids];
  } catch { return []; }
}

for (const pid of ownerPids()) {
  try { execSync(`taskkill /PID ${pid} /F`, { stdio: "ignore" }); console.log("killed pid", pid); }
  catch { console.log("could not kill", pid); }
}
await new Promise((r) => setTimeout(r, 1200));

const child = spawn(process.execPath, [APP], {
  detached: true,
  stdio: ["ignore", openSync(LOG, "a"), openSync(ERR, "a")],
});
child.unref();
console.log("started pid", child.pid);
await new Promise((r) => setTimeout(r, 1500));
