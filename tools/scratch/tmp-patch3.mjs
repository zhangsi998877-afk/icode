import fs from "node:fs";
const p = "D:/kaifa_stu/icode/tools/verify-online-parity.mjs";
let s = fs.readFileSync(p, "utf8");
const before = `  await ctx.addCookies(jar);
  log("online login cookies:", jar.length);`;
const after = `  // The IDE authenticates with the USERID cookie on .icode.org.cn plus the
  // SESSION/SERVERID pair on service.icode.org.cn. A fresh login only refreshes
  // the service cookies, so keep the captured USERID and merge both.
  const saved = JSON.parse(fs.readFileSync("ide-live/storage-state.json", "utf8"));
  for (const c of saved.cookies) if (c.name === "USERID") jar.push({ name: c.name, value: c.value, domain: c.domain, path: c.path, secure: true, sameSite: "None" });
  await ctx.addCookies(jar);
  log("online login cookies:", jar.map((c) => c.name).join(","));`;
if (!s.includes(before)) { console.error("ANCHOR MISSING"); process.exit(1); }
s = s.replace(before, after);
fs.writeFileSync(p, s);
console.log("patched");
