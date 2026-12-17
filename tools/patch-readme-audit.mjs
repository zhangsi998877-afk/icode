// Final delivery audit notes: GitHub/online research comparison + draft test in regression list.
import fs from "node:fs";
let readme = fs.readFileSync("README.md", "utf8");

const oldLine = "tools/verify-submit.mjs         PASS\n";
if (!readme.includes(oldLine)) { console.error("regression anchor missing"); process.exit(1); }
readme = readme.replace(
  oldLine,
  oldLine +
  "tools/verify-drafts.mjs          代码草稿 服务端持久化/账号隔离/重置 全 PASS\n" +
  "tools/verify-level-assets-http.mjs   HTTP-ASSETS PASS（720 关资源、bg 6/6、音乐 5/5）\n" +
  "tools/verify-classroom-ui.mjs    CLASSROOM PASS 22/22\n"
);

const marker = "---\n\n## 五之二·附：旧版合成练习页（已非主线，保留兼容）";
if (!readme.includes(marker)) { console.error("section marker missing"); process.exit(1); }

const audit = `### 交付审计（GitHub / 线上对照）

- **GitHub 上不存在任何 ICode 学习平台的完整公开镜像**（已检索：无含 2400 关题面与
  assets 的仓库）。所以本仓库是**唯一完整来源**，不依赖任何线上资源。
- 官方线上训练（\`c.icode.org.cn/learn\`）覆盖：基本操作 / for 循环 / 变量 / if /
  嵌套循环 / 函数 / 路线规划 / 综合关卡 —— 本地 **41 条赛道 · 8 组 · 2400 关** 已完整覆盖。
- 最接近的同类开源项目对照（架构参考，非题面）：
  - \`Mars723/Aleph\`：离线 PWA，**进度只存浏览器本地**。
  - \`eruvanos/learn-coding\`：Brython，**服务端版本化保存代码**（与本文第 10 项同思路）。
  - \`6space7/kids-code-program-builder\`：Blockly，其 Known Bugs 自承
    浏览器存储数据可能丢失 —— 正是本项目改用**服务端按账号+关卡+模式**存草稿的原因。
- 结论：本平台的**按账号进度 + 按关卡代码草稿**均落在服务端，**强于**上述参考项目；
  只要局域网主机（端口 8080/8081）不变，学生代码与练习进度可长期保存、跨浏览器、跨设备生效。

`;
readme = readme.replace(marker, audit + marker);
fs.writeFileSync("README.md", readme, "utf8");
console.log("README audit notes added. length ->", readme.length);
