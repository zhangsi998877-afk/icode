import { readFileSync } from "node:fs";
const v = readFileSync("./mirror/static/js/vendor.3e84cf5acb67ef14e1f3.js", "utf8");
const pats = [
  [/Vue\.version\s*=\s*['"]([\d.]+)['"]/, "vue"],
  [/version:\s*['"]([\d.]+)['"]\s*,\s*lang/, "?"],
  [/element-ui/i, "element-ui-mention"],
  [/axios\/[\d.]+/, "axios-path"],
  [/VERSION\s*=\s*['"]([\d.]+)['"]/, "VERSION"],
];
for (const [re, name] of pats) {
  const m = v.match(re);
  console.log(name, "=>", m ? String(m[0]).slice(0, 80) : "no match");
}
// common banner comments / license headers carry versions
const found = new Set();
for (const m of v.matchAll(/\/\*\*[^*]*\*\/\s*@version\s+([\d.]+)/g)) found.add(m[1]);
console.log("license @version values:", [...found].slice(0, 10).join(", "));
for (const m of v.matchAll(/axios\/([\d.]+)/g)) { console.log("axios:", m[1]); break; }
for (const m of v.matchAll(/lodash\/([\d.]+)/g)) { console.log("lodash:", m[1]); break; }
