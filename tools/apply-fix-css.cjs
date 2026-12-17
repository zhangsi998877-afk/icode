// Fix: a leftover no-op rule (.adoptLeftBtn.successLeft:not(.abx-bg)::after { content:"" })
// out-specified `button.adoptLeftBtn.successLeft::after`, blanking the 下一关 label.
const fs = require("node:fs");
const p = "ide-live/mirror/ide/static/local-ui.css";
let s = fs.readFileSync(p, "utf8");
const bad = `.adoptLeftBtn.failAcceptClick::after,
.adoptLeftBtn.successLeft:not(.abx-bg)::after { content: ""; }

`;
if (!s.includes(bad)) throw new Error("anchor not found");
s = s.replace(bad, "");
// make the win-dialog labels unambiguous and self-contained
const oldLab = `button.adoptLeftBtn.successLeft::after { content: "下一关"; }
.adoptRightBtn.successRight::after { content: "再试一次"; }`;
const newLab = `/* 下一关 / 再试一次. The win dialog's primary button carries bg_popWin_057 and the
 * last-level variant carries an inline exit.png background, so match on the stable
 * classes and let the last-level rule below override the label. */
button.adoptLeftBtn.successLeft::after,
div.adoptLeftBtn.successLeft::after { content: "下一关"; }
.adoptRightBtn.successRight::after { content: "再试一次"; }`;
if (!s.includes(oldLab)) throw new Error("label anchor not found");
s = s.replace(oldLab, newLab);
fs.writeFileSync(p, s);
console.log("local-ui.css fixed");
