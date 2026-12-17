import { readFileSync } from "node:fs";
const b = JSON.parse(readFileSync("./app/data/levels.json", "utf8"));
let issues = [], pyTests = 0;
for (const [gid, tr] of Object.entries(b.tracks)) {
  const ids = new Set();
  for (const l of tr.levels) {
    if (ids.has(l.id)) issues.push(`${gid} dup id ${l.id}`);
    ids.add(l.id);
    if (!l.task || !l.point) issues.push(`${gid} L${l.id} missing task/point`);
    if (tr.kind === "python") {
      if (!l.starter) issues.push(`${gid} L${l.id} missing starter`);
      if (!Array.isArray(l.tests) || !l.tests.length) issues.push(`${gid} L${l.id} missing tests`);
      else for (const [i, t] of l.tests.entries()) {
        if (!Array.isArray(t) || t.length !== 2) { issues.push(`${gid} L${l.id} test[${i}] malformed`); continue; }
        if (typeof t[1] !== "string" || t[1] === "") issues.push(`${gid} L${l.id} test[${i}] empty expected`);
        pyTests++;
      }
      if (!l.hint) issues.push(`${gid} L${l.id} missing hint`);
    } else if (tr.kind === "blockly") {
      if (!Array.isArray(l.blocks) || !l.blocks.length) issues.push(`${gid} L${l.id} missing blocks`);
      if (!Array.isArray(l.answer) || !l.answer.length) issues.push(`${gid} L${l.id} missing answer`);
      else {
        const bIds = new Set((l.blocks || []).map((x) => x.id));
        for (const a of l.answer) if (!bIds.has(a)) issues.push(`${gid} L${l.id} answer block ${a} not in blocks`);
        if (new Set(l.answer).size !== l.answer.length) issues.push(`${gid} L${l.id} duplicate answer blocks`);
      }
    } else {
      if (!Array.isArray(l.choices) || l.choices.length < 2) issues.push(`${gid} L${l.id} bad choices`);
      if (!l.code || !l.code.includes("main")) issues.push(`${gid} L${l.id} bad code`);
      if (!Number.isInteger(l.answer) || l.answer < 0 || l.answer >= (l.choices || []).length) issues.push(`${gid} L${l.id} answer index out of range`);
      else if (new Set(l.choices).size !== l.choices.length) issues.push(`${gid} L${l.id} duplicate choices`);
    }
  }
}
console.log("python test cases total:", pyTests);
console.log("issues:", issues.length);
for (const i of issues.slice(0, 25)) console.log("  -", i);
