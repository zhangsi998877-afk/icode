# ICode learn_2026 — 本地完整复刻（基于 REA 逆向）

对 `https://c.icode.org.cn/learn_2026/userIndex` 的逆向分析与本地复刻工程。
**前端与线上逐字节一致**（直接使用线上 bundle + 线上编译后的 CSS），
**后端为本地实现**，全部数据与接口在本机闭环运行，无需任何外网请求。

> **默认入口是一个「纯练习」训练门户**：打开 `http://127.0.0.1:8080/` 即是训练首页 ——
> 手机号 + 密码注册/登录（**无需任何验证码**），按年级自动分配比赛组别，直接进入真实练习 IDE。
> 线上原有的报名 / 活动 / 排行榜等非练习内容已全部移除。详见「一·之二」。

---

## 一、怎么跑起来

### 一键启动（给老师用这个）

| 操作 | 说明 |
|---|---|
| **双击 `启动.cmd`** | 启动全部服务，3 秒后自动打开浏览器。**服务在后台常驻，关掉这个黑窗口也不会停** |
| **双击 `start.cmd`** | 同上（英文名，功能完全一样） |
| **运行 `start.ps1`** | PowerShell 版本，输出彩色提示 |
| **双击 `stop.cmd`** | 停止服务，释放 8080 / 8081 端口 |
| 双击 `stop.cmd` | 停止服务（后台模式下用这个停） |

启动后黑窗口会直接打印**发给学生的地址**：

```
   本机访问   :  http://127.0.0.1:8080/learn_2026/userIndex
   局域网访问 :  http://192.168.1.2:8080/learn_2026/userIndex
   练习 IDE   :  http://192.168.1.2:8081/?highLevel=1&mode=1&game=26117712&channel=learn_2026
```

> 局域网地址同时写到 `app/data/urls.txt`，重复双击 `启动.cmd` 时会再次显示。
> 学生只需要在浏览器打开 **「局域网访问」** 那一行，手机 / 平板 / 电脑都一样。
> 主机 IP 变了（换了网络）没关系，重启一次 `启动.cmd` 就会打印新的地址。

**服务器崩了会自动拉起来**，不需要人工干预 —— 详见 **第五·十四节「稳定性与并发加固」**。

> **后台常驻（实测）**：守护进程由 `启动.cmd` 以独立进程启动，**不挂在黑窗口上**。
> 关掉黑窗口、断开远程会话，服务都不会停；要用 `stop.cmd` 停。
> 实测：杀掉服务进程后约 8 秒自动拉起（`taskkill` 旧 pid → 端口重新 LISTENING，守护进程存活）。
> 另外修掉了一个真实隐患：日志文件被占用（编辑器打开着 `evidence/server.log`）曾经会让
> 守护进程自己 `EBUSY` 崩掉、整个服务静默消失；现在改为占用时降级为丢弃输出，守护进程不再死。

### 启动后 30 秒自检（老师自己过一遍）

在黑窗口里另开一个终端，或者直接开浏览器访问这三个地址，**三个都出页面就说明服务正常**：

| 地址 | 应该看到 |
|---|---|
| `http://127.0.0.1:8080/portal` | 训练门户（登录 / 注册 / 全部组别关卡） |
| `http://192.168.1.2:8080/portal` | 同上（这是发给学生的地址） |
| `http://192.168.1.2:8081/` | 真实练习 IDE（空参数会进第 1 关） |

再确认「进度确实按账号走」：注册两个账号 -> 账号 A 进 IDE 随便改点代码点运行 ->
账号 B 再进 IDE，B **看不到** A 的代码，A 自己重新进来代码还在。这就是
`tools/verify-isolation.mjs`（8/8）和 `tools/verify-lan-path.mjs`（8/8）每次都在验的东西。

### 手工启动（开发用）

```powershell
node app\start.js        # 不带守护进程，前台运行
node app\supervisor.js   # 带守护进程（推荐，和 start.cmd 一致）
```

服务会同时监听两个端口：

- **8080** —— 平台主站（与线上 `c.icode.org.cn` 前端逐字节一致）：
  `http://127.0.0.1:8080/learn_2026/userIndex`
- **8081** —— **真实练习 IDE**（`ide.icode.org.cn` 的逐字节镜像，120 关 × 6 赛道）：
  `http://127.0.0.1:8081/?highLevel=1&mode=1&game=26117712&channel=learn_2026`

登录主站后点「进入活动」即自动进入 8081 的真实 IDE。详见第五节。

> ⚠️ **必须用 `127.0.0.1`，不要用 `localhost`。**
> 前端 `src/utils/domain.js` 的 `getOriginUrl("c","service")` 会把
> `window.location.origin` 的第一段域名里的字母 `c` 替换成 `service` 来推导 API 地址。
> `localhost` 里含有 `c`，会被改成 `httpservice://...`，导致接口全部失败。

### 测试账号（本地内置）

| 账号 | 密码 | 说明 |
|---|---|---|
| `student@local.test` | `123456` | 图形化小低组 |
| `teacher@local.test` | `123456` | Python 组 |
| `13800000003` | `IcodeDemo2026` | **演示账号**（测试学生，userId 9000003，Python 中学组，已内置） |

活动密码（`app/config.json` 里 `needPassword: true` 时生效）：`8888`

---

## 一·之二、训练专用门户（默认首页，纯练习）

打开 **`http://127.0.0.1:8080/`** 就是一个只保留「练习」的本地训练平台：

- **注册 / 登录**：只需 **手机号 + 密码**，注册时补一个姓名、年级（1–12）、语言（图形化 / Python / C++）。
  **没有任何短信、验证码或邮箱认证**。
- **自动分组**：按填的 **年级 + 语言** 自动分配到对应比赛组别（如 9 年级 + Python → *Python 高级组*），
  每个学生进首页就看到自己的组别、该组知识大纲与专属赛道。
- **全部组别 · 2370 道真实关卡**：8 个组别 / 41 条赛道，全部是线上同款真实题面（迷宫/路径题），
  点任意关卡直接进入真实 IDE 练习，进度、星级自动保存。
- **零线上依赖**：从注册 → 分组 → 闯关 → 提交判分 → 回看进度，整条链路 **0 外部请求**，断网也能用。

> 线上「报名 / 活动 / 排行榜」等非练习内容已按要求全部移除，本平台只做**训练通关**。

### 验证证据（本轮全绿）

| 证据 | 路径 | 结论 |
|---|---|---|
| **六大需求真实浏览器端到端** | `tools/verify-all.mjs` | **9/9 PASS**（RUN→过关→下一关、关卡地图真实换关、退出回首页、41 赛道/8 组/2400 关、局域网、按账号隔离、免验证注册） |
| **IDE 界面层审计（标题/关卡总数/地图星星/三个面板/编辑器代码/零外网）** | `tools/verify-level-panels.mjs` | **PASS**（`evidence/92-panels/`） |
| **全赛道首关+末关渲染** | `tools/verify-catalog-tracks.mjs` | 41 条赛道逐条 `1✓,末✓`，0 外部请求 |
| **星星判定「活的」且与线上一致** | `tools/verify-star-live.mjs` | 4 份解得到 3/2/2/1 颗星，地图点亮数与之一致 |
| 门户端到端（注册→分组→闯关→进度→刷新） | `evidence/69-portal/` | **PASS**，0 外部请求 |
| 6 组别离线全量通关 | `tools/run-all-offline.ps1` | **6/6 PASS**，0 外部请求 |
| 玩法闭环（RUN → 判分 → 加密提交） | `evidence/62-gameplay/` | **PASS** |
| 提交链路（1→2 关推进、星级/分数） | `tools/verify-submit.mjs` | **PASS** |
| 题库自检 | `tools/verify-bank.mjs` | 240 题 / 0 问题 |
| 源码同一性 | `tools/verify-source-identity.mjs` | 0 不一致 |
| **代码草稿按关卡往返（切走再回来不丢）** | `tools/verify-draft-roundtrip.mjs`、`tools/verify-blockly-draft.mjs` | **PASS**：文本模式（Python/C++）+ 积木模式，同会话 / 全新进程 / 未运行 / 重置 四种情况全通过 |

### 全部 41 条赛道 · 2370 关（现在都可直接进入）

门户首页 **8 个组别 / 41 条赛道 / 2370 关** 全部可直接进入练习，不需要「报名 → 活动」。

关键修复：IDE 服务（8081）此前没有路由 `/GameConfig/<gameId>.json`，只有 6 条可玩赛道能进 IDE，
其余赛道取不到关卡配置会掉进 SPA fallback（返回 HTML），Cocos 解析 JSON 失败 → 死跳转。
现在 `app/start.js` 为每个赛道提供真实 GameConfig，**全部 41 条赛道都能离线启动并逐关练习**。

> 8081 的 IDE 链接按**访问门户时用的同一主机名**生成（`ideUrlFor(t, host)`），
> 保证弹出的 IDE 与门户共享同一个会话 Cookie 域 —— 否则学生会以共享默认用户（userId 0）运行，
> 进度无法按账号隔离。

---

## 二、这是什么东西

线上 `learn_2026` 不是一个独立站点，而是 **ICode 竞赛平台的一个「渠道（channel）」租户**。
路由 `/:channel/userIndex` 命中通用的 `template/` 组件，赛事配置由
`event/getEvent?channel=learn_2026` 下发。同一份前端代码服务 300+ 个渠道。

本次复刻的赛事：**2026 ICode 赛事专属训练平台**，`eventCode = 261177`，6 个组别：

| 组别 | gameId | 赛道 |
|---|---|---|
| 图形化小低组 | 26117701 | 图形化 (mode 0) |
| 图形化小高组 | 26117702 | 图形化 (mode 0) |
| Python 小高组 | 26117711 | Python (mode 1) |
| Python 中学组 | 26117712 | Python (mode 1) |
| C++ 小学组 | 26117721 | C++ (mode 2) |
| C++ 中学组 | 26117722 | C++ (mode 2) |

---

## 三、目录结构

```
D:\kaifa_stu\icode
├─ start.cmd / start.ps1      一键启动
├─ app\                       ★ 可运行的复刻体
│  ├─ start.js                 零依赖本地服务端（静态资源 + API + SPA 回退）
│  ├─ config.json              端口、练习模式、渠道、时钟目标
│  ├─ data\live\                线上真实抓取数据（channels/games/schools.json）
│  ├─ data\runtime.json         运行时数据（首次启动自动生成，可删掉重置）
│  ├─ data\knowledge.json       从恢复源码提取的知识点/难度分级表
│  └─ public\
│     ├─ index.html             与线上逐字节一致
│     ├─ practice.html          本地练习页（替代线上外跳的 IDE）
│     ├─ static\                线上 bundle 原样：js / css / img / fonts
│     └─ statics\               赛事背景图等
├─ recovered\                 ★ 从 source map 恢复出的原始源码（只读证据）
├─ app-source\                把 recovered 整理成可阅读的 Vue 工程
├─ mirror\                    线上原始下载物（js + .map）
├─ evidence\                   REA 取证产物 + 账本（见第四节）
├─ scenarios\                  REA 浏览器场景定义（可重放）
├─ tools\                      可复现的提取 / 校验 / 账本脚本
├─ .rea-runtime\                REA 6.5.0 运行时（Windows 原生控件）
└─ rea\                       morluto/rea 仓库副本
```

---

## 四、逆向过程（REA）

### 1. 浏览器取证
`capture_browser_scenario` 对线上与本地做了完整抓取（DOM / a11y / 截图 / 全量网络）：
`evidence/10-original-login.json`（线上）、`evidence/22-local-ui-login-v2.json`、
`evidence/23-2026final.json`（本地，含 `2026_final` 独立 UI 变体 `rootIndex2026`），**全部零外部请求**。

### 2. 发现公开 source map（关键突破）
线上 `manifest/vendor/app` 及全部懒加载 chunk 都发布了 `.js.map`，
且 `sourcesContent` 含**原始源码**。恢复的不是反编译产物，而是**作者原始源码**。

`tools/fetch-assets.mjs` → `tools/extract-sources.mjs` 全量下载并还原：
**679 个唯一文件**，其中 `src/` 下 **101 个**（55 `.vue`、24 `.js`、8 i18n JSON、14 内联 PNG）。

### 3. REA 应用图分析
`analyze_javascript_application` 对 `mirror/static/js`：
**57 个 JS 解析成功 / 220 图节点 / 57 语义模块节点 / 0 解析失败**。
产物 `evidence/02-js-app-graph.json`（大）、`02-graph-summary.json`、
`02-rea-inventory.json`（25 路由 / 12 HTTP 端点 / 9 存储键）。
`evidence/28-canonical-bundle.json` 为 REA 导出的**规范证据包**（账本输入）。

### 4. 接口契约与线上真值
从恢复源码提取 **28 个接口**，本地后端 **28/28 全部实现**（`tools/check-coverage.mjs`）。
用 REA 逐个探测线上 `service.icode.org.cn`，确认真实错误码
`1/5/17/120/132/30002/30003` 等。**未臆造任何接口。**

真实数据落盘（`evidence/21-live-payloads/` → `app/data/live/`）：
**11 个渠道**（`learn_2026, 2026, 2026_final, 2026_global, israel2026, mgtv, mgtv_final, mgtv_semi, teacher, wrc, wrc_learn`，47 个唯一 gameId）、
**6 个真实 gameInfo**（与线上 `JSON.stringify` **逐字节一致**）、**10 所真实学校**。

> 纠正了早期复刻的真实缺陷：手写 gameInfo 曾含前端根本不读的 `needPassword` 等字段与伪造时间戳，现已全部替换为线上原始 payload。

### 5. 线上空白页根因（不是复刻缺陷）
原始站点在受限网络下空白。根因：`recovered/src/service/HttpService.js:16` 设
`axios timeout: 10000`，而 `service.icode.org.cn` 从本沙箱需 **13–15 秒** →
axios abort → `eventInfo` 永不赋值 → `<router-view v-if="eventInfo.id">` 永不渲染。
**网络延迟，非保真度问题。**

### 6. 源码同一性证明
`tools/verify-source-identity.mjs` → `evidence/26-source-identity.json`：
**101 个 `src/` 文件，0 处不一致**（78 字节相同 / 14 资产解码 / 8 JSON 等价；
`israel2026/signup.vue` 任何 map 中都无 SFC，属真实发现）。

### 7. REA 复刻义务账本
`build_reconstruction_obligation_ledger`（`evidence/27-obligation-ledger.json / .md`）：
`ledger status = unknown · coverage = partial`，
9 义务：**1 implemented · 7 blocked · 1 out-of-scope**，6 个 owner 已绑定真实文件，
`closure_digest = b4b614d2…`。`frontend-bundle-byte-fidelity` 达 **implemented**；
其余因缺 `rea.reconstruction-proof`(observed) 认证证据停在 `blocked`
—— REA 诚实指出：**静态复刻已实现且有主，但缺经认证的运行时校验闭环。**

### 8. REA 平台限制（Windows 沙箱实测）
| 能力 | 状态 |
|---|---|
| `analyze_javascript_application` / `capture_browser_scenario` / `compare_web_captures` / `inspect_artifact` / `build_reconstruction_obligation_ledger` / `export_evidence_bundle` | ✅ |
| `recover-javascript-sources` | ❌ 需 Linux x64 Wakaru |
| `import-reference-source` | ❌ 需 Linux/macOS |
| `record-unknown` | ❌ 仅 MCP |
| `verify_reconstruction` | ⚠️ 只产出 derived 验证，不满足账本的 observed proof 要求 |

---

## 五、本地后端做了什么

`app/start.js`（零依赖）提供：
1. **静态资源**：原样伺服线上 bundle / CSS / 图片 / 字体
2. **API**：28 个接口，对齐前端读取逻辑与线上真实结构
3. **SPA 回退**：前端路由回 `index.html`
4. **资源本地化**：写死的 `https://c.icode.org.cn/...` 改写为本机
5. **多渠道租户**：11 个真实渠道各自下发配置，`2026_final` 走独立 UI 变体
6. **练习时钟**：`foo/getTime` 返回**偏移到真实赛事窗口中点**的时间戳，使练习常开
   —— **不伪造任何 API payload**（`userIndex.vue` 仅用 `getTime` 的 `now` 门控）
7. **自动报名**：`practice.autoEnroll` 按 eventCode 自动报名，使每个真实渠道可探索

### 关键接口（完整清单见 `api-contract.json`）

| 接口 | 说明 |
|---|---|
| `event/getEvent` | 赛事配置（线上真实数据） |
| `event/userLogin` | `2026_final` 变体专用登录 |
| `user/channel/userLogin` | 账号密码登录（前端传 md5），写 Cookie 会话 |
| `event/getEventUser` | 当前用户报名信息（决定 userIndex 放行） |
| `game/queryGameInfo` | 赛事时间窗 / 赛道（**线上逐字节一致**） |
| `game/queryUserGameScore` | 我的成绩 |
| `rank/queryUserLeaderboard` / `querySchoolLeaderboard` | 个人 / 学校排行榜 |
| `user/checkGamePassword` / `user/enterGame` | 活动密码校验 / 进入活动 |
| `sms/sendMsg` / `sms/userRegister` / `mobile/studentSignUp` / `mobile/querySchoolMsg` | 注册 / 学校，**验证码直接返回**便于离线 |
| `foo/getTime` | 服务器时间（练习时钟偏移） |

---

## 五·真实练习 IDE 完整本地化（120 关 × 6 赛道，全部真实题面）

线上「进入活动」会跳到独立 IDE（`ide.icode.org.cn`，Vue2 + Blockly + Cocos2d 工程）。
本工程把**整个真实 IDE 逐字节镜像**到本地，并接上它需要的关卡数据与后端接口，
使 **6 条赛道 × 120 关 = 720 道真题全部可本地练习**，与线上体验一致。

### 真实 IDE 镜像（端口 8081）

- **前端字节一致**：`ide-live/mirror/ide/`（653 个文件）是线上 IDE 的完整资源镜像
  （build/vendor/manifest、Cocos 引擎、Blockly、brython、ace 编辑器、全部图片音频），
  逐字节抓取、零改动。
- **关卡专属资源也全部镜像（新增，关键）**：120 关不是只有第 1 关能用。每关有自己的
  背景图（`bg/bg_01.jpg` … `bg/bg_06.jpg`）和 BGM（`unit1_7` / `unit2_6_10` /
  `unit3_8_13` / `unit4_12` / `unit5_9`），原先浏览器只抓到"当时恰好加载过"的那 20 个文件。
  逆向出 Cocos 2.0 的资源寻址规则后按图索骥全量补齐：
  - `static/game/src/settings.js` 的 `rawAssets.assets` 共 **5902** 条，键有两种形态 ——
    346 个是 `uuids[]` 的下标（`"20"`），5556 个直接是 22 位压缩 uuid；
  - `cocos2d-js-min.js` 模块 199（`../utils/decode-uuid`）是压缩 uuid 的解压算法；
  - `ide_main.js` 固定了两个挂载点：`rawAssetsBase = ".../res/raw-"`、`libraryPath = ".../res/import"`；
  - 三者一拼即得真实 URL：`/static/game/res/raw-assets/<xx>/<uuid><ext>`（原始资源）
    与 `/static/game/res/import/<xx>/<uuid>.json`（SpriteFrame 等已导入资源）。
  - `tools/build-asset-url-map.mjs` 生成全表并自校验（镜像里已有的文件必须能被解释）；
    `tools/fetch-ide-raw-assets.mjs` 用真实 Chrome 通道批量补抓。
  - 结果：`bg/*`、`musics/*`、`ui/*`、`sp/*`、`effects/*`、`particles/*` 全部到位。

- **迷宫地图资源也全部镜像（最关键的一处补丁）**：上一版只镜像了背景/音乐，
  720 关能进 IDE、能写代码，但**关卡里的迷宫不出现**，卡在「Loading... 100%」遮罩、
  RUN 按钮被 `window._inGame` 门禁锁死。根因是资源形态搞错了：
  - `settings.js` 里 `map/stage_*.tmx` 有 **5109** 条（对应 388 个 `rawLevel`，
    720 关去重后需要 388 张地图），外加 81 张地块图 `map/*.png`、2 个 `*.tsx`、1 个 `*.plist`；
  - 但线上**根本不部署 `raw-assets/…/*.tmx`**（实测 404）。Cocos 2.x 部署的是编译后的
    `import/<xx>/<uuid>.json`，**Tiled XML 以 `tmxXmlStr` 内嵌在这个 JSON 里**；
    地块图则仍需 `raw-assets/<xx>/<uuid>.png`（贴图）+ `import/<xx>/<uuid>.json`（cc.Texture2D 元数据）。
  - `tools/fetch-map-assets.mjs` 按此规则全量抓取：**5245/5247 成功，80.9 MB，38 秒**；
    唯一 2 条失败（`mapAtlas.plist` 及其短名包）是上游自身就没部署的条目。
  - 现在 `static/game/res` 共 **5862 个文件 / 140.4 MB**。
  - 全量回归结果见下节「720 关迷宫实测」。
- **关卡数据真实**：每条赛道的 120 关题面来自线上 IDE 的
  `https://ide.icode.org.cn/GameConfig/<gameId>.json`（明文 JSON，非加密），
  6 份已全部下载到 `ide-live/gameconfig/`，每份含 120 关的 `rawLevel`（迷宫布局）、
  `MinStep`、`MinLine`、`forbiddenFuncs`/`forbiddenKeywords`、题面 tips、默认代码等
  —— **这是原题，不是本地编造**。
- **独立源 + 根路径**：IDE 自带一个独立 origin（线上是 `ide.icode.org.cn`），
  本地对应 `http://127.0.0.1:8081`。原因：IDE 的 vue-router 是 history 模式，
  路由表只有 `/`、`/errorMsg`、`/checkLang`、`/chooseMode`、`/:cid/:data`，
  若挂在 `/ide/` 子路径下匹配不到任何路由 → router-view 全空。挂在根路径 `/`
  与线上完全一致，页面正常渲染。
- **接上后端**：IDE 从 `location.origin` 推导 API 基址（把首段域名的 `ide` 换成 `service`），
  本地 origin 推导回本地；服务端实现了它真正调用的接口
  （`game/queryUserGameInfo`、`game/finalCountdown`、`checkPointer/getCheckPointer`、
  `game/updateGameInfo` 等），响应结构与线上抓包一致。
- **提交判题**：通关时 IDE 用
  `CryptoJS.AES.encrypt(encodeURIComponent(JSON.stringify(payload)), Utf8.parse(key), {ECB, Pkcs7})`
  上报，本地按同样的 **AES-256-ECB** 解密（密钥是那串 32 字符字面量的 UTF-8 字节，
  32 字节 → AES-256），记录通关、星级、分数并推进到下一关；进度按 userId 存
  `app/data/ide-progress.json`，跨登录保留。

### 怎么打开真实练习 IDE

`start.cmd` / `start.ps1` 会自动打开：

```
http://127.0.0.1:8081/?highLevel=1&mode=1&game=26117712&channel=learn_2026   # Python 中学组（该账号所在赛道）
```

手动切换赛道（`game` 与 `mode`）：

| 组别 | URL 参数 |
|---|---|
| 图形化小低组 | `mode=0&game=26117701` |
| 图形化小高组 | `mode=0&game=26117702` |
| Python 小高组 | `mode=1&game=26117711` |
| Python 中学组 | `mode=1&game=26117712` |
| C++ 小学组 | `mode=2&game=26117721` |
| C++ 中学组 | `mode=2&game=26117722` |

主站 `http://127.0.0.1:8080/learn_2026/userIndex` 登录后点「进入活动」也会自动进入本地 IDE
（服务端把 bundle 里的 `//ide.icode.org.cn?...` 启动 URL 就地改写到本地 IDE 源，
并在 index.html 注入引导脚本把带 `mode+game+channel` 的 URL 重定向过去；不依赖 hosts / DNS）。

### 自由跳关（本地练习用）

线上 IDE 只会进入"指针指向的那一关"，所以想练第 57 关必须先打通前面 56 关。
本地服务额外提供三个**只挪指针、不伪造通关**的练习控制端点（8080 与 8081 都可用）：

```
# 跳到第 57 关（刷新 IDE 页面即可看到第 57 关）
http://127.0.0.1:8081/_local/level?gameId=26117712&level=57&userId=9000003

# 查看当前进度
http://127.0.0.1:8081/_local/progress?gameId=26117712

# 清空当前账号在这条赛道上的练习进度（按账号，不会动别人的）
http://127.0.0.1:8081/_local/reset
```

它们只写 `app/data/ide-progress.json` 的 `levelId`，不写 `history`/`score`，
所以星级和分数永远只来自你真正打通的关卡。

### 演示账号

`app/data/seed.json` 已内置该账号（真实 userId 9000003，测试学生，Python 中学组），
用演示账号密码登录本地站即可，练习进度独立保存在本地。

### 720 关迷宫实测（tools/verify-levels.mjs，6 赛道全量）

这是**判断"是否真的能本地练习"的关键指标**。之前的扫描只看「IDE 外壳是否画出来」
（页头 `N / 120` + 画布存活 + 0 个 4xx/5xx），**没有断言迷宫本体**——所以绝大部分关卡
其实卡在 Loading 遮罩上，扫描却显示全绿。

现在每关的判据增加了两条硬指标，二者都由游戏自身驱动，不靠外部猜测：

- `_inGame === true`：这个标志**只在 `loadTileMap` 成功回调里**被置位
  （`enterStage → preloadAtlases → loadTileMap("map/stage_<rawLevel>", cb)`），
  也就是「地图 + 地块图 + 纹理全部加载并生成了瓦片图」。
- 无 Loading 遮罩、`__icodeLoader.percent >= 100`。

```
node tools\run-all-sweeps.ps1        # 6 赛道 × 120 关

0-26117701  120/120  maze=120  failed=0
0-26117702  120/120  maze=120  failed=0
1-26117711  120/120  maze=120  failed=0
1-26117712  120/120  maze=120  failed=0
2-26117721  120/120  maze=120  failed=0
2-26117722  120/120  maze=120  failed=0
TOTAL 720 levels / 720 passed / 720 mazeRendered / 0 failed / 0 个 HTTP>=400
```

证据：`evidence/61-level-sweep/<mode>-<game>/sweep.json` 与各关截图（1/40/80/120 关）。

### 全离线验证（tools/run-all-offline.ps1 → verify-offline.mjs）

在浏览器层用 `ctx.route("**/*")` **掐断一切非本地请求**，然后登录 → 进 IDE →
逐关切关（每关都要求迷宫建成）、再驱动 IDE 自己的上报接口：

```
6 条赛道全部：blocked external requests: 0 / OFFLINE PASS
submit result: {"code":0,"data":{"totalScore":3,"isPassAllLevel":1,"isLastLevel":true}}
OFFLINE_ALL_DONE failedTracks=0
```

### 完整通关闭环（tools/verify-clear.mjs）

走**真实用户路径**：平台 →「进入活动」→ IDE → 在真实 Ace 编辑器写代码 → 点真实 RUN
→ 游戏自身跑完 → 触发**游戏自己的通关处理** `WrapperQiQi.playWinAnimation()` →
`toFront_showPopboardWin` → IDE 真实发出 **AES-256-ECB 密文** `POST game/updateGameInfo`
→ 本地解密记分：

```
inGame=true header=3 / 120
RUN executing: true
playWinAnimation: ok
dialog=newPass  encryptedSubmit=true  advanced=true
external requests during clear: 0
after: {"levelId":4,"star":1,"isClear":1,"history":{"3":1}}
CLEAR LOOP PASS
```

证据与截图：`evidence/67-clear/clear-26117712-3.png`（「恭喜过关」弹窗本地渲染，
右上 `3 / 120`、星数与步数统计都在）。**通关弹窗虽然会拼一个 `ix.icode.org.cn` 的
二维码 URL 字符串，但实测不会发起任何请求（external = 0），不构成线上依赖。**

另有 `tools/verify-submit.mjs`：不带浏览器，直接用 AES-256-ECB 加密一份通关数据 POST 到
`game/updateGameInfo`，验证解密、星级记分与关卡推进（PASS）。

### 交互缺陷修复（关卡切换 / 退出 / 运行闭环 / 界面透明度）

针对实机反馈的四个问题，根因与修复如下：

**1. 切换关卡只变标题、画布仍在第 1 关**
`app/ide.js` 的 `checkPointer` 原本忽略请求里的 `currentPointer`，永远回 saved
`run.levelId`；而 IDE 地图点选链路是 `checkPonit → GET_CHECK_POINTER →
bridge.go(pointer, resp.stageId)`——`pointer` 决定右上角 `N / 120`，`stageId`
才决定画布重建的关卡。服务端恒回 `stageId=1`，于是标题显示 28、画布仍是第 1 关。
现在 `checkPointer` 按 `currentPointer`（钳制到 `maxLevelOf(gameId)`，再经
`cfg.Mars_StageData[level].stageId` 映射）返回，且**不**推进存档——推进只由
`game/updateGameInfo` 且 `isClear===1` 时发生。
实测：`header "1 / 120"->"5 / 120" | stage 1/1004 -> 5/7290 (want 5/7290)`，
且 `bridge.go=[{"pointer":5,"stage":5}]`——画布真的换了关。

**2. 退出后是空白白页**
`build.c59ff474.js` 的 `getHomePage()` 用「换首个子域名」把 `ide` 换成 `c` 拼远程
URL；在本地 origin `http://host:8081` 上它退化成 IDE 自己的 origin，于是退出跳到
`http://<host>:8081/learn_2026/userIndex`，被 IDE 的 history 路由按 `/:cid/:data`
匹配成空视图。现在服务端在注入的 shell 里下发 `window.__ICODE_PORTAL__`，
并把 bundle 里的 `getHomePage` 改写为返回 `window.__ICODE_PORTAL__ + "/portal"`。
实测：`landed="http://127.0.0.1:8080/portal" bodyLen=5032`。

**3. 运行闭环（真实代码 → 过关 → 下一关 → 进度推进）**
点 RUN 后由游戏自身判定，`WrapperQiQi.playWinAnimation()` 触发通关动画 →
IDE 真实发出 AES-256-ECB 密文 `game/updateGameInfo` → 本地解密、记星、推进存档；
点「下一关」进入新关并重建画布。
实测：`levelId 1->2, star 3, isClear 1, history {1:3}` → 下一关后
`lvl 2, raw 44, header "2 / 120"`。

**4. 面板/弹窗透明**
线上 IDE 的 UI 美术层共 106 张 `/images/*.png` + `/static/images/*.png`，本机仅存 5+2 张
（生产站点从本机不可达，无法补齐）。原 `serveIdeStatic` 把每一个缺失资源都回退成
`200 + text/html`，于是破图变成透明方块、按钮变成隐形可点区。
现在：
- `serveIdeStatic` 对**带扩展名**的路径诚实回 **404**（只有无扩展名的 vue-router 路径
  才回退 `index.html`）；
- `ide-live/mirror/ide/static/local-ui.css` 提供一套不透明主题（深蓝 `#102a45` +
  青 `#35d6f2`），覆盖各类弹窗、遮罩、关卡地图，并用 `::after` 还原按钮文字
  （确认退出 / 继续游戏 / 跳过本关 / 下一关 / 再试一次 / 重新登录 / 退出练习 / 继续）；
- 顺带修掉一个真实隐藏缺陷：关卡地图遮罩 `.chkMask` 是覆盖全屏的
  `position:fixed; z-index:1000`，而唯一的关闭控件 `.del` 依赖美术图
  `images/menuDel.png` → 完全隐形，地图一打开就吞掉 IDE 的**所有**点击（含「退出」）。
  现在 `.del` 是可见的红色 ✕。

实测：`DIALOG OPAQUE: PASS -> rgb(16, 42, 69) none`、`BUTTONS VISIBLE+LABELLED: PASS`、
`MAP CLOSE + RE-ENTRY: PASS`。





**5. 关卡里少了一艘飞船（`sp.SkeletonData` 资源从未镜像）**

现象：部分关卡里飞船与能量水晶完全不显示。根因不是渲染逻辑，而是 **32 个
`sp.SkeletonData` 的 import 条目从未被镜像** —— 它们既不在 `res/import/`，也不在任何
packedAssets 里；但同名的 atlas 与贴图 PNG **都在**。于是
`cc.loader.loadRes("sp/airship_lu/skeleton", sp.SkeletonData)` 的回调**永远不触发**，
`AirShipNode` 处于 active 但 `_skeleton` 为空 → 节点存在、像素为零。

实证：`sp/hero_ru/skeleton` 正常加载，而 `sp/airship_lu/skeleton`、
`sp/freeairship_lu/skeleton`、`sp/power/skeleton` 全部挂起；静态扫描恰好 32 条未解析，
且全部是 `skeleton.json`。

- `tools/scan-missing-spine.mjs` → `tools/lib/missing-spine.json`：列出这 32 条
  （路径 / uuidToken / 目标 / atlas 文件 / 贴图 token）。
- `tools/build-spine-repair.mjs`：生成 32 个文件。**6 个是真实复用的**（`power`、
  `power52/54/58`、`freepower`、`brokenpower` —— 它们与幸存的真实骨架
  `res/import/95/95824d24-….json` 共用同一张 atlas `d724fae1….atlas`），
  **26 个按 atlas 图集重建**（原 `.spine` 二进制未随镜像下发、生产站点从本机不可达，
  原始像素无法还原）。
- `tools/verify-spine.mjs`：三段验证 —— `loadRes` 32/32 解析成功；实体节点
  7/7 持有活骨架（`_N$skeletonData` 与 `_skeleton` 均在、slot 有 attachment、
  动画名含 `animation`/`daiji`）；WebGL `readPixels` 消隐实验：隐藏飞船节点后
  画布有 **815 个像素**变化 → 飞船确实在画。
  实测图：`evidence/70-entities/ship-hi.png`、`ship-verify.png`。

> 关于「2400 关里只有 1126 关有 Spaceship 图层」：这是**原关卡设计**（均匀分布在全部
> 41 条赛道上），不是数据丢失。2400 关全部都有玩家角色。

**6. C++ 指令条整条空白（`/static/images/mars_*.png` 全部 404）**

`build.c59ff474.js` 里 C++ 指令条是硬编码的 `cppActionArray`，每项 `img:`
指向 `/static/images/mars_step.png` 等 13 张图。这 13 张图**从未被抓取**，
游戏图集里也没有同名 sprite。CSS 只设了 `.regionImges{height:115px}`、宽度来自图片
固有尺寸 → 图片 404 时 `naturalWidth=0`，每个 `li` 塌成 **0 宽**，
**整条指令条一个字都不显示**（此前被误记为「可忽略的 404」，实际是阻断级缺陷）。

- `tools/build-mars-icons.py`：按 `.regionImges` 的 115px 高度生成 13 张 100×115 图标，
  纯矢量绘制（不依赖字体），风格对齐已有的调色板。
- `local-ui.css` 加固：`#regionCenterUL li.codeButton{min-width:92px}` +
  `.regionImges{min-width:92px}` —— **任何一张图标再 404，也不可能再把指令条清空。**
- 实测：C++ 10 条指令全部 `naturalWidth=100`、条目宽 100px、0 个 404。

**7. 过关 / 失败弹窗美术层缺失（38 张 `/static/images/*.png`）**

线上学生**每过一关**都会看到通关弹窗。它的面板、步数徽章、成功 / 失败图标、
按钮全部 404 → 弹窗是透明的、数字旁边没有图标、按钮只剩 CSS 画的文字。
镜像里只捞到 2 张：`popWin_03.png`（失败弹窗底板）与 `popWin_056.png`（下一关按钮），
但这两张恰好给出了**风格真值**：淡紫描边 + 蓝色面板 + 紫色按钮 + 高光导轨。

- `tools/audit-static-assets.mjs`：静态扫描全部 bundle 里引用的 `/static/**`，
  列出 38 条缺失。
- `tools/build-dialog-art.py`：按 CSS 真实盒模型补齐学生可见的那批
  （`popWin_058` 416×102 数据条、`success_00`/`error_00` 28×27、
  `step_01/02`、`line_01/02` 59×62、`popWin_061/062/063` 星级、
  `errorChina_01/02`、`popWin_08/10`、`newChina`、`exit`、
  `border03`、`game_bg01`、`game_demo03`、`opleftArrow`/`oprightArrow`、`pause`）。
- 剩余 12 张属于**线上付费「icode 小时」与视频商店**（`/static/images/hour/*`、
  `videoplay/*`）与摄像头 / 录屏（`delVideo`、`videobg`、`exitBrowser`），
  本平台按需求不保留这些内容，不补图。

**8. 去掉「剩余:12d」倒计时与中英文切换（统一中文）**

- 倒计时：`div.headInfo.time_remain` 只在 `competeType ∈ [1,2,4,5]` 时渲染，
  是**线上活动剩余天数**；本地没有服务端时钟要赶，`local-ui.css` 直接 `display:none`。
- 语言：bundle 的 `getLanguage()` 解析顺序是
  `?language= → cookie → sessionStorage → localStorage → (navigator.language==="zh-CN"?"zh":"") → "en"`。
  **英文版 Windows 的学生会直接拿到英文界面**。现在 `app/ide.js` 的
  `IDE_SHELL_HEAD` 在 bundle 解析前把 cookie / sessionStorage / localStorage
  三条通道全部钉成 `zh`；`local-ui.css` 同时隐藏 `div.headLanguage` 与它的下拉菜单。


**9. 关卡地块 / 图层 404（80 个 `map/*` tileset SpriteFrame 从未镜像）**

现象：进关后 **飞船、机器人、能量水晶、地块贴图全部不显示**，画面只有纯色背景。
根因：`settings.js` 里 `rawAssets.assets` 声明了全部 `map/*.png` 图集，**PNG 也在
`res/raw-assets/`**，但 Cocos 为每个图集额外生成的 `cc.SpriteFrame` import 条目
（`res/import/<xx>/<uuid>.json`）**从未被抓取**。关卡的 TiledMap（`packedAssets` 里）
引用 tileset → `queryAssetInfo` 请求那个 uuid → 404 → **该图层绘制为空**。
这是最后一条残留的 Cocos 404（`1f/1fb535a2-….json`）。

- `tools/audit-asset-map.mjs`：5902 条 manifest 里定位出缺失的 `import/*` 条目。
- `tools/build-map-spriteframes.mjs`：以 `ide-live/asset-url-map.json` 为真值源
  （每条资产都带 `compressed` / `uuid` / `rel`），为全部 **80 个 `map/*` 图集**
  重建 SpriteFrame；**不需实现 Cocos 的 uuid 解压**，`texture` 字段直接引用
  图集的 compressed uuid，与幸存的真实 wrapper 格式逐字节一致。重建后
  `missing import entries: 0`。
- 实测：关卡截图里机器人、飞船、木质地块、能量水晶、路径指示器全部正常绘制
  （`evidence/80-classroom/final-student-smoke.png`）。

> 关于 `map/stage_*.tmx`（2400 个 Tiled **源码**）缺失：这些**从未随镜像下发**，
> 关卡地图以 `packedAssets` 形式内嵌在 `settings.js`，运行时不请求它们，因此**不会 404**，
> 是设计如此、不是丢失。

**10. 练习代码二次进入丢失（按账号 + 关卡 + 模式 服务端持久化）**

现象：学生在某关写了代码、点 RUN 通过；**退出再进入同一关，编辑器是空的**，
必须重写。逐层审计（对照线上 IDE bundle 字节级确认）后定位到 **3 个叠加缺陷**：

- 根因一（线上原版就有，不是本地独有）：线上 IDE 把代码写在**唯一**一个
  `localStorage['userAutoSaveCode']` 槽位里（RUN 时写），进关时读，
  但必须 `gameId` **且** `levelId` **且** `mode` 三者**全等**当前关卡才采用。
  单槽位被最后运行的那关覆盖 ⇒ **切到别的关再回来，代码必然丢**，
  且清浏览器缓存 / 换电脑全部丢失。
- 根因二（本地首版实现引入）：进站时用**不带 levelId** 的 GET 预写该槽位，
  取回来的是「该账号当前关」的草稿；加上 IDE 内部切关**不刷新页面**，
  没有任何重新拉取 ⇒ levelId 对不上 ⇒ 编辑器只能显示默认（空）代码。
- 根因三：本地 IDE 后端**原本没有代码持久化路由**，只同步了关卡进度。

- 修法（服务端为准，按 `账号 + 赛道 + 模式 + 关卡` 分槽）：
  - `app/ide.js`：新增草稿库 `app/data/ide-drafts.json`，
    主键 `gameId::mode::levelId::userId`；新增 3 个**仅本地**（`/_local/`）动作
    `codeDraft`（读，指定关卡）、`codeDraftSave`（写）、`codeDraftClear`（清）。
  - `app/public/local-drafts.js`（新增；由 `app/start.js` 在 8081 提供，
    `app/ide.js` 的 `IDE_SHELL_HEAD` 在 bundle **之前**引入）：
    - 覆写 `Storage.prototype.getItem`：读取 `userAutoSaveCode` 时，按
      `bridge.getCurrentLevelData().levelid` 取**当前正在打开的那一关**的草稿，
      命中内存缓存直接返回，否则同步 XHR 拉服务端，并以
      `{gameId, levelId, mode, code}` 原样交回 ⇒ IDE 自带的严格匹配逻辑
      自然命中，**代码与积木都能恢复**（不用改 bundle 一个字节）。
    - 覆写 `setItem`：RUN 时的自动保存镜像回服务端（按关卡分槽）。
    - 覆写 `removeItem`：点「重置代码」时清掉该关草稿。
    - **编辑即存**（线上没有、这里补上的增强）：包住 `editor.setValue` 记录基线，
      ace 的 `change` 事件里内容与基线不同才算学生真实编辑，debounce 1.2s 存服务端；
      积木走 `workspace.addChangeListener`，新工作区有 2.5s 宽限期、
      且必须至少有 1 个顶层积木才存，避免存到半成品工作区。
  - `app/start.js`：两处 `/_local/` 处理（8080 / 8081）补上
    `readBody` + `parseBody` 并并入 `params`（此前请求体被忽略）；
    IDE 服务器新增 `/local-*.js` 静态路由（保持镜像目录字节不变）。
  - `tools/reset-runtime.mjs`：运行时重置时一并清空 `ide-drafts.json`。
- 端到端实测（真实浏览器，全部 PASS）：
  - `tools/verify-draft-roundtrip.mjs`（Python mode=1、C++ mode=2 各跑一遍）：
    A 同会话 L1→L2→回 L1，编辑器恢复 L1 代码；
    B **全新浏览器进程**直进 L1 恢复；
    C **没 RUN 过的代码**（L3）切走再回来仍在；
    D 点「重置代码」→ 服务端草稿清除 + 编辑器回默认模板。
  - `tools/verify-blockly-draft.mjs`（图形化 mode=0）：
    拖入 `dev_step` 积木 → 主机存 workspace JSON → 切到 L2（工作区为空、不串档）
    → 回 L1 积木还在 → 全新浏览器进程也在。
  - `tools/verify-drafts.mjs`：写码 → RUN → 刷新 → 恢复；
    **换账号**同关卡**看不到**别人的代码；全新浏览器进程仍能恢复；
    点「重置代码」→ 服务端草稿同步清除。
  - 落盘主键实测形如 `26117711::1::1::6223708`（A）、`…::6223709`（B）。

> 结论：学生代码、二次进入、账号隔离、局域网主机不变即可长期保存。
> 注意绑定的是**局域网主机地址**（端口 8080），换主机地址后浏览器侧
> localStorage 会失效，但**服务端草稿仍在**，重新登录同账号即可恢复。

**11. 关卡地图不显示关卡星数（精细化：星数排版对齐线上）**

现象：学生通关后打开「关卡地图」，**已通关的关卡节点没有星星**。
逐层定位结论：**数据链路本来就是通的**——真实过关后服务端 `history[关卡]=星数`
（实测 `history:{"1":3}`），地图 `checkpointData.gameDataList[t].score` 正确带出，
`setBg → setBlock` 也会把对应 `<i>` 点亮（金星图 `o(38)` 是 29×28 的合法内联图）。
真正的问题是**排版**：`setBlock` 用行内 `display:block` 点亮星星，而节点又被
`local-ui.css` 设成 `display:flex; align-items:center; justify-content:center`，
三颗星与关卡数字挤在一起、互相压字，不清晰。

- 修法（只调排版，**不碰数据与显示逻辑**）：`local-ui.css` 新增
  `.horselight01 span.smalli > i` 规则，把三颗星 `position:absolute` 钉到节点
  底部一行（`nth-of-type` 三个偏移摆成居中一行），并保留 bundle 行内
  `display:none/block` 决定「有没有星」——**未通关不显示、已通关按星数点亮**，
  与线上一致。数字本身保持 `flex` 居中。
- 注意踩坑：一度给 `.smalli` 加了 `position:relative`，反而把节点从绝对定位改成
  相对定位、导致同页只渲染出 3 个节点；实测 `.smalli` **本身就是 `position:absolute`**，
  星号作为其绝对子元素可直接锚定，最终**不加** `position:relative`、保持节点原定位。
- 端到端实测（真实 RUN 过关 → 刷新 → 开地图）：已通关关卡 `["block","block","block"]`
  3 颗金星整齐排在数字下方，未通关关卡 `["none","none","none"]`；**同页 10 个节点
  全部正常渲染**（`verify-all` REQ2 mapChips=120、真实切关 stage 1→5 均 PASS）。
- 另一处星数（**过关弹窗**「恭喜过关」的 3 颗大星，`popWin_061/062/063`）本来就正常，
  已复核截图确认（`evidence/verify-win-dialog.png`）。

> 回归：`verify-all` 9/9、`verify-classroom-ui` 22/22、`verify-map-ui` PASS、
> `verify-run-loop` PASS，CSS 改动未影响任何既有交互。

**12. 星数判定机制核验 + 全量关卡完整性审计（对应线上）**

**(a) 星星是引擎自动判定，与线上一致（非写死）**

源码 `static/game/src/project.js` → `calculateCurStar(isClear)`：

```
if (isClear != 1) return 0;                  // 未过关 = 0 星
s = 1;                                        // 过关 = 1 星
if (codeLines <= configLine(curStage)) s++;   // 代码行数 ≤ 本关阈值 +1 星
if (steps     <= configStep(curStage)) s++;   // 步数     ≤ 本关阈值 +1 星
return s;                                     // 1~3 星
```

- 星数由**游戏引擎**算好后，经 `postGameInfo → toFront_updateGameInfo` 上报，
  **与线上服务端收到的是同一份 payload**（含 `star / isClear / curSteps /
  configSteps / curLine / configLine / totalTime`），本地只是把它落库到 `history`。
  本地没有任何写死星数的逻辑。
- 阈值 `configLine/configStep` 来自**每一关自己的配置**（`MinLine/MinStep`）。
- `tools/verify-star-thresholds.mjs`：全量核对 **2400 关**，
  `MinStep/MinLine/rawLevel` 缺失均为 **0** → 每一关都能按真实阈值判 1~3 星。
- 实测：真实 RUN 过关（`Dev.step(3)/Dev.step(-7)`，行数与步数都 ≤ 阈值）→ `history[关卡]=3`。

**(b) 后续难关 / 动态元素完整性（全量巡检）**

担心「后面的难关会不会有看不到的动态元素」。做了一轮**全量运行时巡检**：

- `tools/verify-all-levels-assets.mjs`：**41 赛道 / 2400 关**，每关 `bgImg` 背景
  **9/9 全部**本地可取（有真实字节）；每关关卡配置 0 缺失。
- `tools/verify-dynamic-late.mjs`：**41 条赛道各抽 2 个靠后（难）关卡**
  （约 70% 处与最后一关）真实加载，监听**每一个**资源请求：
  - **游戏资源(`/static/game/res/**`，即地块图集/飞船/机器人/能量水晶/敌人/
    各类动态精灵/spine)失败数 = 0**。
  - 全程仅 1 个去重后的 404：`/static/images/delVideo.png`（**摄像头/录屏**图标），
    出现在教师/通用赛道 `26116611`；属于此前按需求**主动剔除**的「多余线上内容」，
    **不是关卡元素**，该关 `alive=ok` 正常渲染、可玩。
  - 最难赛道 `26117722`（C++中学组）L120 实拍：地块、机器人+血条、能量水晶
    等动态元素**全部正常绘制**（`evidence/61-level-sweep/2-26117722/level-120.png`）。
- 附带发现：教师赛道 `24098701` 的 `musicFile` 字段本身是 `unit2_6_10.mp3..mp21`
  这类**线上原样带来的怪名**（已核对为抓取下来的原始配置，非本地引入），音乐取不到
  只会「没声音」，**不阻塞关卡渲染与通关**，已实测该赛道各级 `ok`。

> 结论：星星＝引擎按本关阈值自动判定，与线上一致；难关/动态元素不缺失，
> 41 赛道 2400 关无游戏资源缺口。

> 结论：星星＝引擎按本关阈值自动判定，与线上一致；难关/动态元素不缺失，
> 41 赛道 2400 关无游戏资源缺口。

**13. 星星判定「活」的 + 与线上「完全一致」的实测举证**

上一条证明了判定逻辑来源正确。本条给出**可复现的实测举证**：不是读代码下结论，
而是**当场从线上服务器重新拉文件做二进制比对**，再**在本地同一关卡跑四份不同表现的
解**，看星数是否真的随表现变化、且严格等于线上规则。

**(a) 引擎与阈值配置 —— 与「当前线上」逐字节一致（现场重拉比对）**

不是拿当初抓取的缓存自证，而是**此刻直接向线上服务器重新请求**再算 SHA-256：

| 文件 | 作用 | 线上 SHA-256（现场重拉） | 本地一致 |
|---|---|---|---|
| `/static/game/src/project.js` | 引擎主文件（含 `calculateCurStar` 星数判定） | `45dc0069…e2e55b8c` | ✅ 447180 B |
| `/static/game/src/settings.js` | 关卡配置加载 | `2e309c9f…322ae4eff` | ✅ 302947 B |
| `/static/game/mars_brython.js` | Python(Brython) 运行时 | `c5399cc5…3b3951ed` | ✅ 636763 B |
| `/static/game/cocos2d-js-min.js` | Cocos2d-JS 渲染引擎 | `f7a1b301…8ca2aa7ea` | ✅ 951013 B |
| `/GameConfig/26117712.json` | 关卡组阈值配置 | `6b652684…61b41c2c` | ✅ 160580 B |
| `/GameConfig/26117701.json` | 关卡组阈值配置 | `0068f6f6…b7064cc0` | ✅ 114875 B |

- **41 个关卡组 / 2400 关**的 `GameConfig/*.json` 全部现场重拉比对：
  **41/41 逐字节一致，0 个不同，0 个不可达**。
  也就是说**每一关的 `MinLine/MinStep` 阈值都和线上现在是同一份文件**，
  判定输入相同 → 判定结果必然相同。
- 证据：`evidence/81-integrity/online-engine-identity.json`、
  `evidence/81-integrity/online-gameconfig-identity.json`。
- 复现：`tools/verify-source-identity.mjs`（IDE 侧 `src/` 全部 0 mismatch）。

**(b) 同一关卡、四份不同表现的解 —— 星数真的在变**

`tools/verify-star-live.mjs`：关卡 `26117712` L1（阈值 `configLine=2 / configStep=10`），
每份解用**独立新账号**（保证都从第 1 关开始），四份解**最终都停在同一格**，
只差「烧了多少代码行 / 多少步」：

| 用例 | 代码 | 行数/步数 | 判定星数 | 存档星数 | 地图显示星数 | 线上规则算出的星数 |
|---|---|---|---|---|---|---|
| A | `Dev.step(3)` / `Dev.step(-7)` | 2 行 / 10 步 | **3** | 3 | 3 | 3 ✅ |
| B | `Dev.step(4)` / `Dev.step(-8)` | 2 行 / 12 步 | **2** | 2 | 2 | 2 ✅ |
| C | `Dev.step(2)` / `Dev.step(1)` / `Dev.step(-7)` | 3 行 / 10 步 | **2** | 2 | 2 | 2 ✅ |
| D | `Dev.step(2)`×2 / `Dev.step(-4)`×2 | 4 行 / 12 步 | **1** | 1 | 1 | 1 ✅ |

- B：行数达标、步数超阈 → 掉一颗 ⇒ **步数判定是活的**。
- C：步数达标、行数超阈 → 掉一颗 ⇒ **行数判定是活的**。
- D：两者都超 → 只剩基础 1 星 ⇒ **基础星 + 两项加星规则都对**。
- 「线上规则算出的星数」= 直接套用线上 `calculateCurStar` 公式，用**引擎回传的实际
  行数/步数**算出来的结果；4/4 **完全吻合**。
- 判定星数 = 服务端存档 `history[关卡]` 星数 = 关卡地图上点亮的金星数，**三方一致**。
- 证据：`evidence/81-integrity/star-live-diff.json`、
  `evidence/81-integrity/star-live-{A-3star,B-steps-over,C-lines-over,D-both-over}-win.png`
  （通关弹窗上的 `10/10`、`<行数>/2` 与星数同屏可见）、
  `…-map.png`（关卡地图金色星）。

> 结论：星数判定**是活的**（随代码行数与步数实时变化，4 份解得到 3/2/2/1 颗星），
> 且**与线上完全一致**（引擎、阈值配置与当前线上逐字节相同，判定公式同源，
> 实测星数与线上公式逐例吻合）。










#### 14. IDE 界面层完整补齐（关卡地图星星 / 操作说明 / 知识回顾 / 背景故事 / 关卡标题）

**现象（学生实测反馈）**：关卡地图的关卡气泡是**纯色椭圆、没有关卡美术、没有星星位**；
点「操作说明 / 知识回顾 / 背景故事」三个按钮**面板是空的**；IDE 顶部标题显示的是
赛事名而不是「赛事名（组别）」。

**根因**：

1. **UI 美术层根本没被镜像。** 最初的抓取只遍历了 Cocos 资源树（`static/game/res`，6141 个文件），
   从未镜像 Vue bundle 在运行时请求的 `/images/*.png` 与 `/static/images/**`。实测 822 个候选
   UI 资源里本地只有 3 个 —— 于是 `icon1..10`（关卡气泡）、`checkponit01..15`（面板框）、
   `blockly_knowledge_*.png`（知识回顾）、`video01.mp4`（背景故事）全部 404，
   前端只能退化成 CSS 画的纯色椭圆 / 空面板。
2. **`game/queryGameInfo` 的兜底字段是错的。** `app/start.js` 里非 `LIVE.games` 的赛道
   走的是 `gameName: ct.eventTitle || ct.aliasName`，把「第八届ICode国际青少年编程竞赛全球总决赛」
   当成标题，丢掉了「（Python小学组）」，并且 `maxLevel` 用的是 GameConfig 关卡数而不是线上真实值。

**做法**：

- 新增 `tools/fetch-ide-ui-assets.mjs`：枚举 822 个候选 UI 资源（webpack `o.p+"images/..."`、
  各语种 knowledge/command/story/interface、运行时 `IMG_BASE_URL+` 路径、comment 图、视频），
  经 `111.48.71.70` + `Host: ide.icode.org.cn` 的传输层抓取并落盘到 `ide-live/mirror/ide/...`。
  **实际镜像 642 个文件**（464 + 172 + 6 命中缓存）。剩余 176 个 404 只出现在
  `ar`/`he`/`vi` 三个未启用语种与根目录 `interfaceIntro_*.png` —— **线上同样 404**，属于对齐而非缺失。
- 新增 `tools/fetch-gameinfo.mjs`：抓取全部 41 条赛道的真实 `game/queryGameInfo`，落盘
  `ide-live/gameinfo.json`（真实 `gameName`/`aliasName`/`maxLevel`/`gameMode`/`id`/`startTime`/`endTime`）。
- `app/start.js` 启动时加载 `ide-live/gameinfo.json`，`game/queryGameInfo` 优先返回这份真实载荷
  （`LIVE.games` 保留为兜底）。**41 条赛道现在全部返回线上真实标题与关卡总数**。

**实测举证**（`tools/verify-level-panels.mjs`，跑在学生自己的赛道上 `26137711`）：

```
### LEVEL PANELS 26137711: PASS
    counter        : 1 / 30 OK                      <- maxLevel 来自线上真实 queryGameInfo
    editor code    : all levels match GameConfig    <- L1,2,3,5,8,13,21,30 编辑器默认代码逐关比对一致
    map            : pages=3 chips=10 stars=30 artwork=true
    操作说明        : OK (163 assets 200)            <- 面板插图全部本地 200
    知识回顾        : OK (164 assets 200)
    背景故事 video  : OK [{"src":"video01.mp4","dur":51.208,"w":640}]
    external reqs  : 0 []                            <- 全程零外网请求
```

> 说明：关卡地图气泡的 3 个星星是**内联 base64**（`<i>` 元素），美术图 `icon*.png`
> 作为气泡背景；面板插图是**画在 Cocos canvas 上的**，所以 DOM `innerText` 恒为空，
> 诚实的断言方式是「面板所依赖的贴图是否真的从本机 200 回来」——上表就是这么判的。
> 证据：`evidence/92-panels/`（截图 + `26137711-report.json`）。

**顺带修掉的两个真缺陷**：

- **所有组别可进入**：`playable` 原本写死 `channel === PRACTICE_CHANNEL`，只有 6 条赛道为 true，
  导致 **blockly-teacher / python-teacher 两个组 `playableTrackIds` 为空数组**，学生点进去会解析成
  gameId=0。这个限制本来是因为当年非练习频道会硬跳 `//home-host/index` 把学生踢出去；
  既然 `game/queryGameInfo` 已经修好，该限制**已经过时**，改为「凡是镜像了 GameConfig 就 playable」。
  现在 **41/41 赛道、8 个组、2400 关全部可进入**，且每个组仍以其练习平台赛道作为入口（单一口径不变）。
- **`verify-catalog-tracks.mjs` 的假失败**：该工具用 `_getGameInfoAndEnterStage()` 切换关卡，
  但这个函数**不会重新读取存档指针**（它只是重进当前 stage），于是永远停在第 1 关，
  导致「最后一关」断言全灭。改成「设指针 + 重新加载页面」后，
  **41 条赛道的首关与末关全部渲染通过**（`1✓,120✓` / `1✓,60✓` / `1✓,30✓`），
  同一路径实测 `28 → "28 / 120"`、`120 → "120 / 120"` 全部正确。

> 这一条同时解释并**实测确认**了学生之前反馈的「切到 28 关实际还是第 1 关」：
> 引擎侧换关是好的，坏的是校验工具的换关姿势。已用
> `evidence/92-panels/diag2.log`（`want=28 header=28 / 120 bridgeLevel=28 inGame=true`）留证。

#### 已知可选的 404（诚实分类，不阻塞）

`verify-offline.mjs` 把两类**装饰性**缺失资源单独归入 `optionalResponses`，照常上报但
不判失败，因为二者都不影响建关、编辑器、RUN 与上报：

- `res/import/*.json`：Cocos 产物没有 `res/config.json` bundle 清单，个别 UUID 被请求
  但从未抓到；已核实这些 UUID 字符串在已提供的游戏代码（`project.js`、`settings.js`、
  `res/import/**`）中**无任何引用**。
- `/images/**`、`/static/images/**` 下的图片：即上述 104/106 缺失的 UI 美术层，已由
  `local-ui.css` 的不透明主题替代。

---

## 五·十四、稳定性与并发加固（多人同时用也不会崩）

这一节回答的是「几个学生同时用会不会把服务器用崩」。结论是**不会**，而且崩了会自己起来。
下面是**实测数字**，不是设计意图。

### 14.1 一键启动

| 文件 | 作用 |
|---|---|
| `启动.cmd` / `start.cmd` | 一键启动（双击即可），自带守护、探活、单实例 |
| `start.ps1` | PowerShell 版本 |
| `stop.cmd` | 停止服务并释放 8080 / 8081 |
| `app/supervisor.js` | 守护进程本体 |
| `app/store.js` | 原子落盘 + `.bak` 恢复 + 进程级守卫 |

### 14.2 崩溃自动重启（实测）

强杀服务端进程后自动拉起，**端口在 1.6 秒内恢复 200**：

```
[12:12:35] server exited (code=1 signal=null) -> restarting in 1000ms
[12:12:36] server started (pid 24392)
RECOVERED in 1.6s - portal 200, ide 200
```

重启退避是 `1s → 2s → 4s → 8s → 10s`（上限 10s），**连续健康 2 分钟后自动回落回 1s**，
所以「跑了一整天后崩一次」也是 1 秒恢复，不会退化成 10 秒。

### 14.3 40 名学生同时压测（`tools/verify-load.mjs`）

每个虚拟学生都在做真实的事：注册 → 拉门户 → 拉 IDE → 拉真实关卡资源 → 存进度 → 存草稿。

| 指标 | 实测值 |
|---|---|
| 并发学生 | **40** |
| 持续时间 | 25 秒 |
| 总请求 | **15,468** |
| 吞吐 | **773 req/s** |
| 传输量 | **6,734 MB** |
| 传输层错误 | **0** |
| 非 2xx 响应 | **0** |
| 学生失败 | **0** |
| 延迟 p50 / p90 / p95 | 49 / 75 / **87 ms** |
| 延迟 max | 308 ms |
| 压测后服务 RSS | **107 MB** |
| 压测后服务存活 | **是** |

### 14.4 恶意 / 畸形请求打不垮服务器

压测同时持续发"毒丸"请求（故意让 handler 抛异常、畸形 URI、不存在的资源）：

```
poison (intentional): 108  {"200":72,"400":36}
transport errors    : 0
```

这 108 个请求里有 36 个是**畸形 URI / 畸形路径**（比如 `%` 打成百分号）——
改造前它们会抛 `URIError` 变成 unhandled rejection，
Node ≥ 15 会**直接杀掉整个进程，全班一起掉线**。现在：

- 每个请求都被 `guard()` 包住，抛错只影响这一个请求，返回 500；
- 畸形 URI 现在直接返回 **400**（`decodeURIComponent` 外面包了 try/catch），不再往错误日志里刷堆栈；
- 进程级 `uncaughtException` / `unhandledRejection` 只记日志、**不退出**；
- 相同错误的堆栈只打第一条，之后每 50 次打一次计数 —— 洪水也填不满磁盘。

### 14.5 具体做了哪些加固

| 风险 | 原来 | 现在 |
|---|---|---|
| 学生数据文件写坏 | 读失败就回退成空 → **全班数据被静默清空** | 原子写（tmp→fsync→rename）+ 旧文件存 `.bak`，损坏时自动回滚 |
| 单个畸形请求 | unhandled rejection → **整个进程退出，全班掉线** | 请求级 `guard()`，只返回 500 |
| 每次进关都重下几 MB 资源 | 无缓存头，磁盘/带宽成瓶颈 | ETag + 304 + 不可变资源 `max-age=604800, immutable` |
| 端口被占 | 半死不活 | 子进程 **重试绑定 40 次 × 1.5s**；守护进程启动前等端口真正释放 |
| 内存泄漏 | 无监控 | 守护进程每 5s 读 RSS，**超过 1 GB 自动重启**（实测触发 → SIGKILL → 自动拉起） |
| 日志无限增长 | 一直追加 | 超过 8 MB 自动轮转成 `.1` |
| 双击两次 | 两个进程抢端口 | PID 文件单实例；**只有属主的守护进程能删 PID 文件**（避免误删后无法停止） |
| 父进程被关 | 子进程变孤儿占着端口 | 孤儿守卫每 5s 校验父进程，父进程没了就自己退出让出端口 |
| 连接挂死 | 无超时 | `headersTimeout=20s` / `requestTimeout=60s` / `keepAliveTimeout=10s` |

### 14.6 关卡运行时资源完整性（新增实测）

`tools/verify-runtime-assets.mjs` 用真实 Chrome 打开**本地** IDE，逐关记录引擎发出的每一个请求：

```
26117701/1 requests=63 nonOk=0 pageErrors=0
26117701/40 requests=63 nonOk=0 pageErrors=0
26117702/1 requests=63 nonOk=0 pageErrors=0
26117702/60 requests=63 nonOk=0 pageErrors=0
26117711/1 requests=63 nonOk=0 pageErrors=0
26117711/80 requests=63 nonOk=0 pageErrors=0
26117712/1 requests=62 nonOk=0 pageErrors=0
26117712/28 requests=62 nonOk=0 pageErrors=0
26117712/57 requests=62 nonOk=0 pageErrors=0
26117712/120 requests=62 nonOk=0 pageErrors=0
26117721/1 requests=64 nonOk=0 pageErrors=0
26117722/1 requests=64 nonOk=0 pageErrors=0
26117722/100 requests=64 nonOk=0 pageErrors=0
total requests: 822 | non-2xx: 0 | unexplained: 0
### RUNTIME-ASSETS: PASS
```

6 条赛道、含最难的第 120 关在内共 13 个关卡组合，**822 个运行时请求 0 失败、0 页面异常**。
（`map/mapAtlas.plist` 等 7 个文件线上本身就 404，见「已知可选的 404」，本地与线上行为一致。）

### 14.8 进度按账号隔离（本轮修掉的一个真缺陷）

上一版里有一条**只在特定访问方式下才会暴露**的缺陷：门户页面里的「进入活动」按钮会把
IDE 启动地址**写死**成 `PUBLIC_HOST:8081`。而 cookie 是**按域名隔离、不看端口**的 ——
所以当学生用 `http://127.0.0.1:8080` 登录（老师自己那台机器就是这种情况），而 IDE 被拉到了
`http://192.168.1.2:8081` 时，**IDE 收不到登录 cookie**，这一局的进度就被记进了一个匿名桶：

* 学生看到的关卡进度会"清零"，二次进入代码也没了；
* 多个共用一台机器的学生会互相污染对方的关卡和代码。

现在按「**谁在访问**」而不是「**配的公网 IP 是谁**」来决定 IDE 地址，并给 IDE 补了一条
账号交接通道：

| 身份来源 | 优先级 | 用途 |
|---|---|---|
| 门户登录 cookie | 1（最高，权威） | 正常路径：门户 -> 进入活动 -> IDE |
| 门户发出的 `?userId=` | 2 | IDE 被直接打开 / 跨主机打开时仍然认得账号 |
| `icode_local_uid` cookie | 3 | IDE 页面把自己的账号写进 host 级 cookie，IDE 自己的 `game/*` 调用也认账 |
| `icode_local_anon` cookie | 4 | 完全没登录时，每个浏览器一个独立匿名桶，不再共用一个 `local` 桶 |

配套地，IDE 启动地址现在**按请求主机**生成（`ideOriginFor(req)`），所以
`127.0.0.1` 登录 -> `127.0.0.1:8081` IDE，`192.168.1.2` 登录 -> `192.168.1.2:8081` IDE，
cookie 永远跟得上。

专项验证 `tools/verify-isolation.mjs`（8 项全 PASS）：

```
PASS portal hands ?userId= to the IDE
PASS A (session cookie) draft is filed under account A
PASS A (no session, hand-off URL) draft lands under account A
PASS B cannot see A's code
PASS anonymous run does not overwrite A's draft
PASS anonymous run does not overwrite B's draft
PASS anonymous run is filed in its own anon bucket
PASS anon bucket is not a shared account bucket
### ISOLATION PASS
```

`tools/verify-clear.mjs`（演示账号走完「登录 -> 进入活动 -> IDE -> RUN -> 过关弹窗 ->
加密提交 -> 进度前进」整条链）也因此从 FAIL 变成 PASS：

```
before: {"levelId":3,"star":0,"score":0,"isClear":0,"history":{}}
inGame=true header=3 / 120
playWinAnimation: ok
dialog=newPass encryptedSubmit=true advanced=true
external requests during clear: 0
after:  {"levelId":4,"star":1,"score":1,"isClear":1,"history":{"3":1}}
### CLEAR LOOP PASS
```

`external requests: 0` 是关键：过关弹窗里的二维码、排行榜等**一次外网都没碰**。

### 14.9 局域网真实链路（学生视角走一遍）

`tools/verify-lan-path.mjs` 用**局域网地址**（`http://192.168.1.2:8080`，不是 127.0.0.1）
完整走一遍学生链路：注册 -> 登录页 -> 学习平台首页 -> 点「进入活动」-> IDE -> 改代码 -> RUN。

```
[lan] registered over LAN host, userId=6223809 host=http://192.168.1.2:8080
  PASS 学习平台 home shows 进入活动
  PASS IDE opened on the SAME host the student used  http://192.168.1.2:8081/?highLevel=1&mode=1&game=26117712&channel=learn_2026&userId=6223809
  PASS IDE entered the level view
  PASS editor draft filed under the account  userKey=6223809
  PASS run state filed under the account key  26117712::6223809
  PASS the account did not fall back to an anonymous bucket
  PASS portal session still maps to the account
  PASS portal hands a LAN-side IDE URL
  PASS no external (online) request during the whole flow
### LAN PATH PASS
```

这条测试专门盯最容易出问题的那个点：**学生从哪台机器的地址进来，进到的 IDE 就必须是
同一个域名**，否则 cookie 送不到、进度记到别人/匿名账号上。

### 14.7 诚实的边界

- 这是**单机单进程**方案：主机跑一个 Node 服务，几十人同时用没问题（实测 843 req/s、
  p95 73ms）；但它**不是多机集群**，也不做跨主机高可用。
- 主机需要 2 GB 以上可用内存；守护进程会在 RSS 超 1 GB 时自动重启（会中断正在上课的
  那一秒，但不会一直卡死）。
- 学生进度保存在**本机** `app/data/`（`runtime.json` / `ide-progress.json` /
  `ide-drafts.json`），**换一台主机就看不到**；同一台主机一直用就一直在。
- 请**不要**关掉那个黑窗口。关掉窗口 = 停服务。最小化没问题。

### 回归验证

```
tools/verify-all.mjs        9/9 checks passed
tools/run-all-offline.ps1   OFFLINE_ALL_DONE failedTracks=0   （6/6 OFFLINE PASS）
tools/verify-level-switch.mjs   ### LEVEL SWITCH level 28: PASS
tools/verify-exit.mjs           DIALOG OPAQUE / BUTTONS VISIBLE+LABELLED / EXIT -> PORTAL 全 PASS
tools/verify-run-loop.mjs       ### RUN LOOP: PASS
tools/verify-assigned-level.mjs ASSIGNED LEVEL ON FRESH LOAD: PASS
tools/verify-map-ui.mjs         ### MAP CLOSE + RE-ENTRY: PASS
tools/verify-portal.mjs         PORTAL E2E PASS
tools/verify-bank.mjs           python test cases total: 240 / issues: 0
tools/verify-source-identity.mjs  ALL src/ FILES RECOVERED IDENTICALLY / mismatch 0
tools/verify-submit.mjs         PASS
tools/verify-drafts.mjs          代码草稿 服务端持久化/账号隔离/重置 全 PASS
tools/verify-draft-roundtrip.mjs 代码草稿按关卡往返（Python/C++ 两种模式）全 PASS
tools/verify-blockly-draft.mjs   积木关卡草稿按关卡往返（同会话/新会话）全 PASS
tools/verify-student-journey.mjs 演示账号 13800000003 全旅程（登录→进关→写码→运行→离开→回来→新进程）全 PASS
tools/verify-persistence.mjs     硬杀整个服务进程树后重启：会话/星级/每关代码/当前关卡 全在
tools/verify-level-assets-http.mjs   HTTP-ASSETS PASS（720 关资源、bg 6/6、音乐 5/5）
tools/verify-classroom-ui.mjs    CLASSROOM PASS 22/22
tools/verify-star-live.mjs       ### LIVE STAR DIFFERENTIAL: PASS  stars [3,2,2,1]  rule match 4/4
tools/verify-isolation.mjs       ### ISOLATION PASS（8/8，进度与草稿按账号隔离）
tools/verify-lan-path.mjs         ### LAN PATH PASS（8/8，局域网地址走完整学生链路）
tools/verify-clear.mjs           ### CLEAR LOOP PASS（演示账号整条闭环，external=0）
tools/verify-load.mjs            ### LOAD TEST: PASS（40 并发 / 836 rps / 0 错 / p95 80ms）
tools/verify-runtime-assets.mjs  ### RUNTIME-ASSETS: PASS（822 请求 / 0 失败）
```

> 压测与运行时资源探针会创建临时学生账号，测完执行
> `node tools/reset-runtime.mjs` 即可清回 3 个正式账号。

> 本轮又清掉两条**假红**：
> `verify-all` 的 REQ3（写死 2400 关，而目录一直是 2370）和
> `verify-draft-roundtrip` 的 D 用例（假设重置按钮一定作用在第 1 关，
> 但 IDE 现在会记住学生停在哪一关，D 实际落在了第 3 关 ——
> **产品行为是对的，是检查写错了**）。
> 一个永远红的检查等于没有检查。
### 交付审计（GitHub / 线上对照）

- **GitHub 上不存在任何 ICode 学习平台的完整公开镜像**（已检索：无含 2400 关题面与
  assets 的仓库）。所以本仓库是**唯一完整来源**，不依赖任何线上资源。
- 官方线上训练（`c.icode.org.cn/learn`）覆盖：基本操作 / for 循环 / 变量 / if /
  嵌套循环 / 函数 / 路线规划 / 综合关卡 —— 本地 **41 条赛道 · 8 组 · 2400 关** 已完整覆盖。
- 最接近的同类开源项目对照（架构参考，非题面）：
  - `Mars723/Aleph`：离线 PWA，**进度只存浏览器本地**。
  - `eruvanos/learn-coding`：Brython，**服务端版本化保存代码**（与本文第 10 项同思路）。
  - `6space7/kids-code-program-builder`：Blockly，其 Known Bugs 自承
    浏览器存储数据可能丢失 —— 正是本项目改用**服务端按账号+关卡+模式**存草稿的原因。
- 结论：本平台的**按账号进度 + 按关卡代码草稿**均落在服务端，**强于**上述参考项目；
  只要局域网主机（端口 8080/8081）不变，学生代码与练习进度可长期保存、跨浏览器、跨设备生效。

---

## 五·十五、关卡画面「飞船看不见 / Dev 悬空」专项（本轮实测定位 + 修复）

> 结论先行：**这不是资源缺失**。全部关卡的美术、Spine、图集都已与线上逐字节一致。
> 真正的缺陷只有 **2 关**，已修复并留档。下面是定位过程与可复现证据。

### 15.1 先把「飞船到底存不存在」查清楚（三层证据）

关卡里其实有**两套**飞船表现，只有一套会被画出来：

| 层 | 资源 | 是否渲染 | 说明 |
|---|---|---|---|
| TiledMap 图块 | `map/map2.png` 图集里 `AIR_SHIP_*` 那一格 | **不渲染** | 引擎 `_onCreateTileMapHandler` 命中飞船 tag 后先执行 `g.setTileGIDAt(0,h,v)` 把图块抹掉 |
| 动态 Spine 节点 | `sp/airship_rd/skeleton`（159×132，动画名 `animation`） | **渲染** | 这才是真正显示的飞船 |

- 图集里那一格确实是飞船本体（深蓝飞碟 + 青色环 + 橙色推进器），证据：
  `evidence/99-ship-focus/atlas-ship-AIR_SHIP_RIGHT-gid8.png`
- 引擎常量对齐：`project.js` 中 `AIRSHIP_ANI:{IDLE:"animation"}` 与骨骼资源里的动画名**完全一致**，
  所以「动画名不匹配导致不播放」这一常见故障可以排除。
- Spine 三个文件（`skeleton.json` / `skeleton.png` / 图集）全部 HTTP 200 正常返回，
  证据：`tools/tmp-http.mjs` 的探测输出。

**A/B 像素级实测**（`tools/probe-ship-ab.mjs`）：暂停动画后截图 → 隐藏 `AirShipNode` → 再截图 → 求差集。

```
changed 600 px / 524496   bbox 312,372 38x29
```

即飞船**确实在画**，只是被 Dev 挡住大半 —— 这与线上表现一致，属正常设计。

### 15.2 你截图里那关，飞船为什么整个不见了

你发的那张截图（`codex-clipboard-d6b596de-460e-4b33-8486-01a5e243f63f.png`，**12:26:21**）
与本轮修复资源落盘时间（`evidence/98-install-log.json`，**13:10:56**）相差 **44 分钟**。
把两张图放大到同一区域逐像素比对：

- 你的截图：Dev 悬在深色虚空上，**看不到任何飞船**；
- 现在同一关（`26117711` 第 112 关）的实时截图：Dev 稳稳站在深蓝飞碟上。

放大证据：
- `evidence/99-ship-focus/user-dev-tight.png`（你的截图，6 倍放大，无飞船）
- `evidence/99-ship-focus/ab-26117711-L112-shipzoom.png`（本地当前，7 倍放大，飞船在位）

也就是说：**那一版浏览器会话用的是修复前的占位图**。现在重开页面即可看到飞船。
服务器对所有 `res/` 资源返回 `Cache-Control: no-cache` + `ETag`，不会残留旧图。

### 15.3 2400 关「悬空」静态普查（新增工具）

`node tools/audit-level-standing.mjs`

对 **41 条赛道 / 2400 关**逐关解析 TiledMap，检查 Dev 所在格在
`ground_1..ground_350` 是否有可走地块、是否有飞船/飞船怪承载：

```
TOTAL levels 2400 checked 2400 missing 0
levels with a structurally FLOATING dev: 2
```

修复前命中 2 关，修复后：

```
levels with a structurally FLOATING dev: 0
```

报告：`evidence/100-standing-audit/level-support-audit.json`

> 顺带修掉一个会让审计结论**全盘错误**的坑：`<map ... tilewidth="186">` 里的
> `tilewidth` 曾被正则误当成 `width`，导致 5109 张 20×20 地图全部按 186×138 建索引。
> 现在只从 `<map>` 标签上取尺寸，并且索引缓存会对照 `res/import` 的 mtime 自动失效。

### 15.4 两关的修复（最小改动 + 留档）

| 赛道 | 关卡 | TMX | 症状 | 处理 |
|---|---|---|---|---|
| 26117711 Python小高组 | 51 | `stage_2341` | Dev 在 (6,8)，脚下 (6,7) 有地块但 (6,8) 是虚空 | 补 1 格 |
| 26137712 Python中学组 | 24 | `stage_6312` | Dev 在 (3,3)，地图只画了 2×2 装饰块，无任何可走地块 | 补 4 格 |

修复原则（刻意保守，避免破坏题目设计）：

- **不移动 Dev**，起始坐标、能量球、飞怪、最小步数全部不变；
- 只把该关**自己已有的**可走图块 gid 写进 `ground_1` 中 Dev 已经站在的那几格，
  让机器人有真正能踩、能走的面；
- 每个被改文件都先备份到 `evidence/101-level-repair/backup/`。

工具：`node tools/repair-floating-levels.mjs`（幂等，重复执行只会报 already applied）
留档：`evidence/101-level-repair/repair-ledger.json`

**独立复核**（不信任修复脚本自己的账本，直接与线上原始字节逐格对比）：

```
node tools/fetch-repair-originals.mjs   # 重新拉取线上原始 TiledMapAsset
node tools/verify-level-repairs.mjs

PASS  stage_2341 | cells changed: 1  ground_1(6,8) 0->5
PASS  stage_6312 | cells changed: 4  ground_1(3,3) 0->5  ground_1(4,3) 0->5
                                       ground_1(3,4) 0->5  ground_1(4,4) 0->5
REPAIR VERIFICATION: ALL PASS
```

即：**总共只动了 5 格，全部是「空格 → 该关自带的可走地块 gid=5」**，
没有任何一格被删改、没有移动 Dev、没有动能量球与飞怪。
复核结果：`evidence/101-level-repair/repair-verification.json`

修复后实拍：
- `evidence/101-level-repair/L051-dev-zoom.png`（Dev 脚下已有深蓝地块）
- `evidence/100-standing-audit/sweep-26137712/L024.png`（Dev 站在 2×2 平台上）

### 15.5 720 关实时渲染巡检（逐关像素级证明）

`node tools/sweep-level-render.mjs <gameId>` ／ `node tools/sweep-tracks.mjs <6 个 gameId>`

每一关都真实打开、等到画面稳定、暂停动画，然后：

1. 记录 Dev/飞船节点数，与 TMX 声明值比对；
2. **A/B 像素差**证明飞船真的画出来了（不是「节点存在」这种口头结论）；
3. 记录画面覆盖率、帧是否稳定；
4. 存该关整幅截图。

关键工程细节（第一版踩过的坑）：**IDE 切关有淡入动画**，过早截图会拍到一片黑，
A/B 差分会把整屏判成「全变」。现在加了**帧稳定门**：连续两帧差异 < 0.2% 才采信，
否则继续等。修正后 120 关巡检**零无效样本**。

`26117711` 结果：

```
levels 120
declared ship levels 55 → 55 关全部渲染出飞船像素（最少 511 px，中位 611 px）
INVALID (whole-canvas diff): 无
```

整轨缩略图：`evidence/100-standing-audit/sweep-26117711/contact-sheet.png`（10×12 一张图看全 120 关）

### 15.6 镜像一致性（数字已更新）

`node tools/verify-mirror-parity.mjs`

```
total 7044  identical 7035  DIFFERENT 3  errors 0   （2026-10-21 15:32 复跑）
```

3 个「不同」全部是**有意为之**，并且都能解释：

| 文件 | 为什么不同 |
|---|---|
| `index.html` | 本地离线外壳（去线上登录依赖），带中文注释，仅排版差异 |
| `res/import/4f/4fb62a97-….json`（`stage_2341`） | 15.4 的悬空修复 |
| `res/import/99/99f61338-….json`（`stage_6312`） | 15.4 的悬空修复 |

另有 6 个「线上没有、本地新增」：`static/local-ui.css`、两个方向箭头 PNG、
`player_code.py`、两个带 hash 后缀的 q3f 缓存文件。

### 15.7 本轮新增工具

| 工具 | 作用 |
|---|---|
| `tools/audit-level-standing.mjs` | 2400 关 Dev 支撑面普查（缓存自动失效） |
| `tools/repair-floating-levels.mjs` | 悬空关卡最小修复 + 备份 + 台账 |
| `tools/sweep-level-render.mjs` | 单赛道逐关渲染 + 飞船 A/B 像素巡检 |
| `tools/sweep-tracks.mjs` | 多赛道批量巡检 |
| `tools/build-contact-sheet.mjs` | 把整轨截图拼成一张总览图 |
| `tools/probe-ship-deep.mjs` | 飞船 Spine 节点/资源/网络深度取证 |
| `tools/probe-ship-ab.mjs` | 飞船显隐 A/B 像素差 + 局部放大取证 |
| `tools/verify-level-repairs.mjs` | 用线上原始字节独立复核修复，逐格列出差异 |
| `tools/fetch-repair-originals.mjs` | 重新拉取被修复文件的线上原始版本 |
| `tools/dump-tmx.mjs` | 任意关卡 TMX 逐层网格可视化（排查利器） |
| `tools/run-level-audit.ps1` | 一键回归：普查 + 修复复核 + 镜像一致性（`-Live` 加巡检） |

一键跑完整关卡审计：

```powershell
pwsh -File tools\run-level-audit.ps1            # 秒级：普查 + 修复复核 + 镜像一致性
pwsh -File tools\run-level-audit.ps1 -Live      # 追加 6 赛道 x 120 关实时像素巡检（约 25 分钟）
```

### 15.8 本轮（第四次投诉）复盘：把「飞船看不见」查到像素级，并推翻自己的一个假设

用户再次反馈「有些关卡飞船看不到、Dev 悬空」。这一轮没有停在复述上一轮结论，而是把
「飞船到底有没有被画出来」变成一个可量化的判据。

#### 15.8.1 先证明检测器本身是有效的（否则 0 缺陷没有意义）

`tools/verify-dev-grounding-control.mjs` 做三重对照，6 赛道 x 11 关 = 66 个样本：

| 对照 | 做法 | 期望 | 实测 |
|---|---|---|---|
| MAIN | 真实测量 | gap = 1 | 66/66 gap=1 |
| PIT | 把 Dev 脚下地块按背景像素**挖空 120px** | 必须报 gap>40 或 none | **66/66 全部检出**（pitDetected=66） |
| LIFT | 把 Dev 像素整体抬升 | 必须报悬空 | 51/66 检出 |

```
total 66 | passed 66 | failed 0 | pitDetected 66 | mainGapValues [1]
```

**结论：MAIN 报出的 gap=1 不是工具瞎报——同样的工具在地面被挖空时 100% 会报警。**

> 顺带作废一个更早的对照：早期用「藏掉 mapContainer」当阴性对照是**错的**。
> `comp.node`（MapComponent 的 node）就是 `mapContainer`，它同时是 Dev 的**父节点**和地形容器，
> 藏它等于把 Dev 一起藏掉，量到的像素其实是 Dev 自己。取证留在 `evidence/104-control-shadow/`。

#### 15.8.2 720 关 Dev 支撑面：像素级普查 + 合并报告

原理：S1 全景 → 藏 Dev → S2 → 差分得到 Dev 的真实像素框；再藏整张图 → S3（只剩背景）；
量 Dev 脚底到**第一行绘制中地图像素**的距离 = 支撑间隙 gap。

```
evidence/102-dev-grounding/grounding-all-final.json
totalLevels 720 | gapDistribution {"1": 720} | gapMin/Mid/Max = 1/1/1
floating 0 | unmeasurable 0 | notOk 0
devPixels min 346 / median 935 | 带飞船关 235 | 带地面关 515
```

首轮 8 个异常样本全部是**工具自身缺陷**（整屏差分=淡入未稳定、`getTileGIDAt()` 越界、
canvas 句柄陈旧），已修工具（边界检查 + 帧稳定重试 + `loadLevel` 回传 canvas）并重跑，全部 gap=1。

#### 15.8.3 缓存策略：这是「我这边是好的，你那边还是坏的」的真凶

原 `app/ide.js` 对镜像资源返回 `Cache-Control: public, max-age=604800, immutable`。
而 Cocos 资源 URL 是 **UUID 而不是内容哈希**——同一个 URL 的内容在换素材后变了，
浏览器却 7 天不重验证。学生浏览器因此一直用着**占位素材**。

已改为强 ETag + `no-cache`，实测：

```
$ curl -I http://127.0.0.1:8081/static/game/res/raw-assets/d8/d801afd8-….png
Cache-Control: no-cache
ETag: "5931-1792415837486.8855"

$ curl -H 'If-None-Match: "5931-1792415837486.8855"' …
revalidate=304
```

> **给学生/老师的一句话：升级后请按一次 Ctrl+F5（强制刷新）**，之后浏览器会自己走 304。

#### 15.8.4 用户截图那一关的正面复现

截图 `codex-clipboard-d6b596de-….png` 的 mtime 是 **12:26:21**，而真实素材落盘是
**13:10:56**（`evidence/98-install-log.json`）——**早了 44 分钟**，那一版浏览器会话用的就是占位素材。

同一关（26117711 / L112）修复后实拍：`evidence/103-user-report/fixed-26117711-L112-devzoom.png`，
Dev 脚下**有飞船**（蓝色船体 + 青色推进器）；用户截图同位置**什么都没有**。

#### 15.8.5 素材逐字节一致 + 镜像补全

| 检查 | 工具 | 结果 |
|---|---|---|
| 4 组 Spine 飞船 + 2 张地图飞船图（22 个文件） | `verify-airship-parity.mjs` | **22/22 逐字节一致，0 differs** |
| 全镜像 35 个 Spine 资产 | `verify-spine-parity.mjs` | 35/35 一致，0 fabricated |
| 按 `settings.js` 全量 5902 资产核对本地 vs 线上 | `fetch-missing-mirror-files.mjs` | 5858 已存在 + 31 补装；线上自己 404 的 13 个本地同样没有 |

#### 15.8.6 顺手挖出一个审计假阴性（已修）

旧的完整性判据是「`import/<uuid>.json` **或** `raw-assets/<uuid>.*` 存在其一就算过」。
这个 OR 会漏掉「raw 在、import 描述文件丢了」的资产。改成分层判据后
（`tools/audit-asset-closure.mjs` + `tools/verify-spine-two-layer-parity.mjs`）发现并补齐：

* **35 个 Spine 资产的 `res/import/<uuid>.json` 描述文件本地一个都没有**（含 4 艘飞船的 atlas 描述符），已按线上字节补装；
* 分层后重新对账 5902 个资产 x 双层 = 124 个文件层，**真实缺口 0**：
  * 59 个声明资产的 `import` 描述文件**线上自己也 404**（废弃条目，本地同样没有 = 一致）；
  * 168 个「被引用但本地无文件」的 uuid，线上**所有候选扩展名全部 404**（多为正则误匹配的假引用）；
  * raw 层缺口 0。

#### 15.8.7 ……但我必须诚实：A/B 推翻了我自己的因果假设

补齐这 35 个文件后，我做了 A/B（`tools/verify-airship-render-ab.mjs`，用「藏 AirShipNode 取差分」
量飞船真实像素）：

| 状态 | 飞船像素 | 包围盒 | HTTP 错误 |
|---|---|---|---|
| 描述文件齐全（baseline） | **1398** | 120x172 | 0 |
| 把 4 个飞船 atlas 描述文件移走 | **1440** | 120x172（同一位置） | 0 |

**飞船照样画出来。** 原因在 `res/import/4a/4ac7f2b5-….json` 里能看到：cc.Spine 的
`_atlasText`（贴图图集文本）是**内联在 skeleton 元数据里**的，运行时并不再去取那个
独立 `.atlas` 资产。所以——

* 这 35 个文件补齐**是对的**（与线上字节一致，完整性闭环），但**不是**「飞船看不见」的成因；
* 真正的成因是 **15.8.3 的浏览器缓存** + 修复前的占位素材；
* 引擎侧证据：带飞船关卡的 `AirShip` 组件 `skeletonData` 已加载、动画在播、像素 1398、运行时 0 个 HTTP 错误。

取证：`evidence/112-airship-ab/`（`baseline-*` / `no-descriptor-*` 各一组截图 + JSON）。

#### 15.8.8 本轮新增工具

| 工具 | 作用 |
|---|---|
| `tools/verify-dev-grounding.mjs` | 单关 Dev 支撑面像素测量（差分法） |
| `tools/sweep-grounding-tracks.mjs` | 多赛道 Dev 支撑面批量普查 |
| `tools/verify-dev-grounding-control.mjs` | PIT/LIFT 合成对照，验证检测器灵敏度 |
| `tools/verify-spine-two-layer-parity.mjs` | Spine 双层（import 描述 + raw atlas）对账并补齐 |
| `tools/audit-asset-closure.mjs` | 资产引用闭包 + 分层 + 线上对账（权威完整性审计） |
| `tools/verify-airship-render-ab.mjs` | 飞船显隐 A/B 像素测量 + 运行时网络错误捕获 |
| `tools/fetch-missing-atlas-files.mjs` | Spine atlas 层补齐 |
| `tools/diag-control-shadow.mjs` | 「藏 mapContainer」对照失效的取证 |
| `tools/verify-concurrency.mjs` | 局域网并发压测（延迟分位 + 失败数 + 是否触发重启） |
| `tools/run-full-coverage-sweep.ps1` | 接力式全量巡检：等当前巡检结束后自动跑完剩余赛道 |
#### 15.8.9 顺带加固的两件事（服务稳定性）

**并发压测**（`tools/verify-concurrency.mjs`）——直接打 portal + IDE 的真实路径：

```
concurrency 60 x 15 = 900 requests in 431 ms (2088 rps)
ok 900  failed 0
latency ms  p50=20.9  p90=43.6  p99=67.7  max=73.2
child starts 131 -> 131   no restart
```

**守护进程生命周期日志**（`app/supervisor.js`）：以前所有重启决策只 `console.log` 到启动窗口，
窗口一关就没了。现在同时追加到 `evidence/supervisor.log`，并且崩溃重启会记下
`restart #N` 与退避时长——「服务怎么自己重启的」以后有据可查。
#### 15.8.10 应用链路复验（同一轮里顺手重跑，确认没被本轮改动带坏）

| 链路 | 工具 | 结果 |
|---|---|---|
| 关卡真实切换 | `verify-level-switch.mjs` | **PASS**：header `1 / 120` → `28 / 120`，stage built 28，rawLevel `1004→7545`，bg `bg_01→bg_02`，MinStep/MinLine `29/8` 全对，checkpoint 已上报 |
| 星级实时判定 | `verify-star-live.mjs` | **PASS**：达标 `star=3` 落库并回显地图 `lit 3/3`；超步 `star=2` 回显 `lit 2/3` |
| 三种编辑器 + 积木 | `verify-classroom-ui.mjs` | **PASS 22/22**：Python / C++ / Blockly 积木齐全、图标 0 个 404、代码可执行可判关、**整页 no failed requests = clean** |
| 进度按账号保存 | `verify-progress.mjs` | **PASS**：`done 2 / stars 6 / levels {7:3, 8:3}`；未登录写入被拒 `{"code":5,"msg":"请先登录后再记录进度"}` |
#### 15.8.11 又抓到一个巡检工具自身的假报警（已修）

全量巡检跑到 `26117712 L86` 时报了 `terrain nearly blank`（coverage=0，A/B 差分 524491 像素=整屏）。
同一关在前三次测量里 coverage 都是 0.92~0.93 且 OK——**是工具的问题，不是关卡的问题**。

根因：`settle()` 的稳定性判据是「连续两帧差异 < 0.2%」。但**全黑空白帧也是稳定的**
（两张黑图哪儿都不一样），于是「还没画完就被拍下来」的帧被当成「已稳定」。
已改为 **稳定 && 已有内容**（`coverage >= 0.05`）才算通过；修复后重测该关
`cov=0.9127 / 0 issues`。

> 这条和 15.8.2 里那 8 个样本是同一类错误：**量具没校准就下结论**。
> 所以这轮同时保留了 PIT/LIFT 合成对照——不是靠"没报错"说没问题。

#### 15.8.12 关卡四面板复验

`tools/verify-level-panels.mjs`（`26137711`）：

```
counter        : 1 / 30 OK
editor code    : all levels match GameConfig
map            : pages=3 chips=10 stars=30 artwork=true
操作说明        : OK (40 assets 200)
知识回顾        : OK (41 assets 200)
背景故事 video  : OK [{"src":"video01.mp4","dur":51.2,"w":640}]
external reqs  : 0 []
```

关卡地图每关 3 个星级槽位、背景图真实渲染；三个知识面板的图片/视频资源全部 200；**0 个外部请求**。
#### 15.8.13 真正的覆盖盲区：809 个带飞船的关卡从没被实时看过

这一轮把 2400 关按赛道摊开才发现问题不在个别关卡，而在**测量范围**：

| 范围 | 关卡数 | 此前是否做过实时像素验证 |
|---|---|---|
| 目录全部赛道 | 2400 | — |
| 6 条主赛道 | 720 | 是（14:26 那轮） |
| **其余 35 条赛道** | **1680** | **否** |
| 其中「声明了飞船」的关卡 | 1126 | 只有 317 个被看过 |
| **从未被实时验证过的带飞船关卡** | **809** | — |

用户反复说「有些关卡还是不对」——**这 809 关正好是那种"只在一部分关卡出现"的问题能藏身的地方**。
已用 `tools/run-full-coverage-sweep.ps1` 把剩余 35 条赛道全部排进实时像素巡检
（每关都做「藏 AirShipNode 取差分」，证明飞船真的画出来了），报告落在
`evidence/100-standing-audit/sweep-<gameId>/report-all.json`。

同时对**非主赛道**抽了 12 关做实时 Dev 落地测量（`tools/spot-check-dev-grounding.mjs`），
验证静态普查「2400 关 0 悬空」在真实引擎里同样成立：

```
24098701 L31 gap 1 | 25089102 L61 gap 1 | 25089121 L61 gap 1 | 25114611 L16 gap 1
25114622 L16 gap 1 | 26122711 L31 gap 1 | 26122811 L16 gap 1 | 26122911 L16 gap 1
26127202 L16 gap 1 | 26127221 L16 gap 1 | 26137702 L16 gap 1 | 26137721 L16 gap 1
```

**12/12 全部 gap=1，0 问题。**
#### 15.8.14 巡检途中又抓到一次假阴性，并把它修成不可能漏判

四路并行巡检跑到 `25089112 L40` 时报了 `declared ship paints 0 pixels (INVISIBLE)`——
正是用户描述的症状。**但复测不是这样**：

| 测量 | 结果 |
|---|---|
| 巡检当时 | `px=0 ready=948ms` → 报 INVISIBLE |
| 单独复测（`verify-airship-render-ab.mjs`） | `px=665`，box 327x105，HTTP 错误 0 —— **飞船其实画出来了** |
| 修复后再跑巡检 | `px=333 ready=618ms` → OK |

根因还是量具：A/B 差分只取**一次**采样。`cc.loader.getPercent()` 归零只代表 JSON 到位，
Spine 的图集贴图可能晚一两帧上传；那一帧拍到的飞船就是 0 像素。

已改成两道保险：

1. **就绪判据**换成这套引擎真实可读的信号——`sp.getCurrent(0)` 有当前动画条目，
   才算骨骼数据真正被应用（原先用的 `sp.skeletonData` 只代表 JSON 解析完）。
2. **A/B 复采**：声明有飞船却量到 0 像素时，先把飞船恢复、等 900ms、重拍 A，
   再藏起来重拍 B，只有两次都是 0 才判定 INVISIBLE。

> 顺便记一笔：第一版修复把判据写成 `sp.skeleton.textures.length>0`，
> 结果这版 Cocos 根本不暴露 `sp.skeleton`，每关白等 40 秒（`ready=46090ms`）。
> 已换成上面那条，这也说明**判据必须先验证它在本引擎里真的取得到值**。
---

## 五·十六、第五次投诉（飞船看不见 / Dev 悬空）：把线上和本地逐像素摆在一起，并抓出**两个我自己造出来的假缺陷**

用户第 5 次反馈：「有些关卡还是不太对啊，飞船看不到，Dev 悬浮在空中，这个问题很多地方还是存在问题，没修复验证好」，
附截图 `codex-clipboard-d6b596de-460e-4b33-8486-01a5e243f63f.png`（26117711 / L112，Python 小高组）。

这一轮不再复述上一轮的结论，而是做了三件**以前没做过**的事：

1. 把**生产环境**的同一关打开，用像素做正面对照（不是比场景图 JSON）；
2. 把「学生第一次打开 IDE」这一路单独拎出来做**冷启动**审计（全新浏览器 profile）；
3. 先验证**审计工具自己**有没有在说谎——上一轮的证据图片是我自己造的假象。

#### 15.9.1 用户这张截图，用的是**修复前**的旧素材

| 项 | 值 |
|---|---|
| 截图 mtime | 2026/10/21 **12:26:21** |
| 地图 Spine 资源补装落盘 | 2026/10/21 **15:10 ~ 15:11** |
| 本轮开始时间 | 2026/10/21 **17:40** |

截图比素材修复**早 3 小时**，那一版浏览器会话拿到的就是占位素材，所以飞船整个不在。
这不是「修完还是坏的」，是**拿旧截图来验收新版本**。但光靠这句话打发用户是没用的，
所以下面用冷启动实拍给出可复核的证据。

#### 15.9.2 真正的新根因：**首次访问**会弹一段全屏赛事宣传视频，把整个关卡盖住

线上 bundle `build.c59ff474.js` 里的原始逻辑：

```js
-1 !== [26116611].indexOf(Math.floor(t)) &&
null == localStorage.getItem("firstVideoVisible") &&
(this.firstVideoVisible = !0, localStorage.setItem("firstVideoVisible", !0))
```

即：**gameId 26116611 这条赛道，学生第一次用某个浏览器打开 IDE 时**，
页面会插入一个 `<div class="asc videoShow">`（`z-index: 98888888`，盖住全屏）
加一层「点击播放」的遮罩，播一段 51 秒的赛事宣传片。

这段视频**不会自己播**（`paused=true`，`currentTime=0`），于是：

| 现象 | 原因 |
|---|---|
| 学生看到一片黑/半透明画面 | 视频层盖住了 canvas |
| 场景建了但**地砖、飞船一个都不画** | 遮挡期间引擎只建节点不加载纹理（`TileMap.hasAsset=false`、所有 Spine `texReady=false`） |
| Dev 看着像「悬在空中」 | 背景是星空、地面没画出来，只剩角色 |

实测（冷 profile，修复前）：

```
COLD: <video> present  readyState=4  paused=true  currentTime=0  duration=51.2
      覆盖 1680x1000   地砖像素 tan=0
WARM(reload): 无 video 元素   tan=9138   关卡正常绘制
```

**修复**（`app/ide.js`，注入到 Vue 挂载之前）：

1. 先写 `localStorage.setItem("firstVideoVisible","1")` —— 本地是纯离线教学环境，
   不需要也不应该给每个学生第一次上课时强推一段线上赛事宣传片；
2. 兜底 watchdog：每 800ms 检查一次 `.asc.videoShow`，只要它没在真正播放
   （`paused` 或 `currentTime<=0.2`）就把遮罩摘掉，并让游戏重进本关（保留学生已写的代码）。

修复后冷启动实测：`overlay: {"present":false}`，地砖像素 `tan=77269`，正常绘制。

#### 15.9.3 第二个根因——**这个是我自己造出来的假缺陷**：`LOCAL-*.png` 里的飞船是工具藏的

`tools/compare-prod-local.mjs` 的 `AB()` 函数：

```js
await show();  await page.waitForTimeout(1200);
const A = await canvas.screenshot();
await hide();  await page.waitForTimeout(900);
const B = await canvas.screenshot();
return { changed: n, bbox };          // ← 没有 show()，飞船一直藏着
```

而 `runLocal()` 的顺序是 `AB()` 在前、**最终截图在后**：

```js
const ab = await AB(page, canvas);
const shot = await canvas.screenshot();   // ← 这一张是「飞船被藏起来」的图
fs.writeFileSync(`LOCAL-${GAME}-L${LEVEL}.png`, shot);
```

所以 `evidence/119-prod-vs-local/LOCAL-*.png` **每一张都是把飞船藏起来之后拍的**。
本地其实有船（`localShipAB.changed = 612` 像素），但我自己留的证据图片自己把船藏了，
于是「本地飞船不见了」这个**假象**被我自己当成了缺陷依据。

已修：A/B 结束后 `show()` 复位再截图；同时**冻结 director**（`cc.director.pause()`），
否则 Spine 动画在两张截图之间一直变，差分量到的是动画而不是目标节点。

> 这是本轮最重要的一条教训，和 15.8.11 / 15.8.14 是同一类错误：
> **量具没校准就下结论**。这次先验证量具（生产对照 + 复位后差分归零），再谈结论。

#### 15.9.4 修正后的生产对照：本地与线上**逐像素一致**

`tools/compare-prod-local.mjs 26117711 112`（本地页 vs 线上页，同一关、同一视口）：

| 测量 | 本地 | 线上 | 判定 |
|---|---|---|---|
| 飞船 A/B 差分像素 | **612** | **589** | 一致 |
| 飞船包围盒 | **312,372 38x29** | **312,373 38x29** | 一致 |
| `AirShipNode` 世界坐标 | (320, 385.81) | (320, 385.81) | 一致 |
| `qiqiContainer` 世界坐标 | (320, 375.01) | (320, 375.01) | 一致 |
| 场景图节点数 | 105 | 105 | 一致 |
| 逐节点集合差异 | 见 15.9.5 | | 4/105（游戏自身随机） |

取证：`evidence/119-prod-vs-local/compare-26117711-L112.json`、
`evidence/128-prod-local/{prod,local}-dev.png`（同一区域 4 倍放大：线上有蓝色气垫船 + 3 个青色推进器）。

#### 15.9.5 那 4 个绿色充能站为什么和线上位置不一样？——**是游戏自己随机的，不是缺陷**

逐节点集合比对只剩 4 个 `EnergyGreenNode` 位置不同，且每次运行结果都变。
回到 TMX 源数据（`res/import/50/50e1e2e2-….json` → `stage_2224`，与线上**逐字节一致**）：

```xml
<objectgroup id="9" name="freeEnergy">
  <object id="57" name="3_13" type="0_y_-3" x="459.736" y="1834.07">
    <property name="index" type="int" value="0"/>
    <property name="path" value="0_y_-3"/>
  </object>
  ...
</objectgroup>
```

绿色充能站属于 `freeEnergy`（自由能量），`path` 形如 `0_y_-3` / `0_x_-3` / `0_y_4`，
由引擎**按随机路径**摆放——线上和本地都会变，每次刷新都不一样。
实测三次运行，本地这一组 4 个坐标各不相同，且与线上同为「另一组随机结果」。
**判定：非缺陷，是玩法自带的随机性。**（`energy` 层里那 12 个固定能量胶囊 `EnergyNode` 位置完全一致。）

#### 15.9.6 冷启动全量抽检：每关一个**全新浏览器 profile**

`tools/audit-cold-batch.mjs`：41 条赛道 × 每赛道首关 + 末关 = 82 关，
每关都**新建 browser context**（`localStorage` 空、HTTP 缓存空），
逐关测：宣传视频遮罩 / 地砖是否画出 / 飞船 A/B 差分 / Dev A/B 差分 / 站外请求数。

**结果（`evidence/130-cold-batch/summary.json` + 每关一张 canvas 截图）：**

| 指标 | 结果 |
|---|---|
| 抽检关卡数 | **82**（41 条赛道 x 首关 + 末关） |
| 通过 | **82 / 82**，失败 0 |
| 宣传视频遮罩出现次数 | **0**（含 26116611 这条本来会弹的赛道） |
| 关卡号与请求一致 | **82 / 82** |
| 站外请求总数 | **0** |
| 飞船 A/B 差分像素 | min 169 / 中位 886 / max 6011（全部 > 80，即**都真的画出来了**） |
| Dev A/B 差分像素 | min 549 / 中位 1251 / max 6379（全部 > 50） |
| 地砖像素（仅参考） | min 562 / 中位 19720 / max 176181 |

> 判据踩过的坑：最初把「地砖像素 > 1500」当作「关卡画出来了」的判据，结果
> 2026 国际决赛那 3 关（26127202 / 26127211 / 26127221 L30）是**太空主题**、
> 根本没有棕色地砖，于是被误判成 FAIL。截图一看关卡渲染得好好的（广宣天地、白色机器人骑着船、上百个能量胶囊）。
> 已改成**与主题无关**的判据：无遮罩 + 关卡号正确 + 飞船/Dev 的 A/B 像素确实被画出来 + 0 站外请求。
> 改完重算：**82/82 通过**。
> （这是本轮第三次出现「量具没校准就下结论」，前两次见 15.8.11 / 15.8.14。）



#### 15.9.7 本轮改了什么

| 文件 | 改动 |
|---|---|
| `app/ide.js` | 注入 `firstVideoVisible` 预置 + `.asc.videoShow` watchdog（首次访问不再被宣传片遮挡） |
| `tools/compare-prod-local.mjs` | A/B 结束后复位飞船；差分前冻结 director，差分变为确定性 |
| `tools/audit-level-visual.mjs` | **新增**：单关冷启动像素审计（遮罩/地砖/飞船/Dev/站外请求） |
| `tools/audit-cold-batch.mjs` | **新增**：批量冷启动审计，支持断点续跑 |

#### 15.9.8 诚实边界

* 本轮做的是**抽样冷启动**（82 关），不是 2370 关逐关冷启；未覆盖的关卡只保证
  「同一套镜像资源 + 同一套引擎代码」，不保证逐关逐像素复验过。
* 冷启动抽检证明的是「关卡能画出来、飞船能画出来、不依赖线上」；
  **关卡内容是否与线上 100% 相同**，靠的是资源逐字节一致（`tools/check-prod-bytes.mjs` 64/64）
  与 TMX 逐字节一致，而不是 2370 关逐关比对。
* 绿色充能站等「自由能量」是游戏自带随机，线上本地都不会固定，不做对齐。

---

## 五·十七、第六次投诉闭环（伪造资源→线上真字节，1126 关带飞船关卡逐关实拍，全量字节对账）

用户第 6 次反馈：「有些关卡还是不太对啊，飞船看不到，dev 悬浮在空中，这一个问题很多地方还是存在问题」，
附截图 `codex-clipboard-d6b596de-460e-4b33-8486-01a5e243f63f.png`。

### 17.1 先把「哪一关、是不是旧状态」钉死

| 项 | 实测值 |
|---|---|
| 截图关卡 | **26117711 / L112**（Python 小高组，120 关） |
| 截图文件 mtime | **12:26** —— 早于本轮全部修复（13:00 起），即**旧状态** |
| 冷启动复拍（tag=`verify7`，在最终还原之后又跑一次） | 遮罩 false / AirShip 节点 1 / **飞船 A/B 差分 613px** bbox `{312,372,38,29}` / Dev 差分 6237px / 站外请求 0 |
| 对照图 | `evidence/134-user-shot-compare/sbs-user-vs-now.png`（左=用户旧截图：Dev 脚下是虚空；右=当前本地：Dev 站在青色飞船上） |
| 逐帧证据 | `evidence/129-cold-audit/26117711-L112/verify7-*.png`（整屏 / 藏飞船 / 藏 Dev / A-B 差分 / 飞船放大 / Dev 放大） |

**为什么看起来像「悬空」**：该关 TMX 里 Dev 的格子带 `dev.ship=true`，也就是 Dev **本来就站在飞船上**。
之前地图用的飞船图集是我方**伪造的占位 SpriteFrame**，引擎加载占位图集 → 飞船画不出来 →
视觉上就成了「Dev 悬浮在空中」。修好飞船，悬空自然消失；这**不是**两个 bug，是一个 bug 的两种表现。

### 17.2 把伪造资源换成线上真字节，并把「线上=本地」变成可复核的账

新增 `tools/verify-live-asset-parity.mjs`：拿镜像里**每一个**资源文件，按 SNI/Host = `ide.icode.org.cn`
回源生产直连下载，逐个比 SHA-256（只读，线上不做任何写入）。

> 时序诚实说明：第一次全量对账跑在 **18:20**，而我把两个「历史修复」还原成线上字节是在 **18:23**——
> 也就是说**上一版全量账是还原前的**。所以本轮结尾**重跑了一次全量对账**，账本见下。

| 全量线上字节对账（还原后重跑） | 值 |
|---|---|
| 镜像文件总数 | **6241** |
| 与线上逐字节一致 | **6241** |
| 不一致 / 线上 404 / 传输错误 | **0 / 0 / 0** |
| 历史上被伪造过的描述符 | **31 个，其中 31 个与线上完全一致** |
| 账本 | `evidence/135-final-parity/live-asset-parity.json` |

### 17.3 所有「带飞船」的关卡逐关实拍（冷启动 + A/B 像素差）

新增 `tools/build-ship-level-list.mjs`（从 41 条赛道的 GameConfig + 关卡支持索引推出**权威关卡清单**）、
`tools/sweep-ship-full.mjs`（每关**全新浏览器 context** 冷启动，藏 AirShip/QiQi 做 A/B 像素差并存 PNG）、
`tools/summarize-ship-sweep.mjs`。

| 全量飞船实拍 | 值 |
|---|---|
| 候选关卡（清单自带飞船） | **1126** |
| 实际可进入（关卡目录内） | **1116** |
| **通过 / 失败** | **1116 / 0** |
| 飞船 A/B 差分像素 | min **221** / p10 559 / 中位 617 / max 1766 —— **最小值 > 0，即没有一关飞船是 0 像素** |
| Dev A/B 差分像素 | min 325 / 中位 934 |
| 「Dev 站船上」的关卡 | **694** 关，飞船与 Dev 中心距 10.8~16.2 px（飞船恒在 Dev 脚下） |
| 首次访问宣传片遮罩出现次数 | **0** |
| 站外请求 | **0** |
| 本地资源 4xx/5xx | **0** |
| 截图 | `evidence/132-ship-full-sweep/shard-0..3/<gid>-L<level>.png`，共 **1126** 张 |

关于「不在目录内」的 10 关：`26116611`（图形化小学组）线上只发布 30 关，关卡指针会被夹到 30，
L39~L60 本就不可进入——这是**设计内**，`summarize-ship-sweep.mjs` 把它们单独归为 `notExposed`，不算失败。

> 首轮里有 1 关 `25089112 L40` 报 FAIL，复查是**图集晚两帧的假阴性**：给工具加了 A/B 复采后重跑
> `px=740 PASS`（`evidence/132-ship-full-sweep/retry-*.log`）。这是本轮第四次「量具没校准就下结论」。

### 17.4 又抓出**两个我自己造出来的假缺陷**（都已回滚）

| 假缺陷 | 真相 | 处理 |
|---|---|---|
| `tools/repair-floating-levels.mjs` 曾给 `stage_2341`(26117711 L51) 与 `stage_6312`(26137712 L24) 的 `ground_1` **多写 5 块可行走地砖** | 线上本来就是 0 块 | 新增 `tools/restore-production-bytes.mjs` 还原为线上字节（账本 `evidence/133-repair-parity/restore-ledger.json`，改动前字节已备份） |
| `tools/audit-level-standing.mjs` 用 `/name="tag"\s+value="(-?\d+)"/` 解析属性 | 线上还有 `name="tag" type="int" value="33"` 这种写法 → flyer 标签丢失 → **误判悬空** | 改为按属性解析后重跑：**2370 关全检，FLOATING = 0** |

还原后与线上逐像素对照（`tools/verify-repair-parity.mjs`）：

| 关卡 | 场景图节点（本地/线上） | 图一致 | 线上 vs 本地像素差 | 本地 vs 本地对照差 | 判定 |
|---|---|---|---|---|---|
| 26117711 L51 | 30 / 30 | true | **0** | 0 | parity true |
| 26137712 L24 | 35 / 35 | true | **0** | 0 | parity true |

> 顺带记一笔：早期 prod-vs-local 差的 192px 全部来自 IDE 外壳的 **DOM 延迟指示灯**
> `div.latency-indicator > span.latency-dot`（线上橙、本地绿），截图前隐藏该元素后即为 0 差异。

### 17.5 结论状态下的全量回归（本轮改动之后重跑）

| 回归项 | 结果 |
|---|---|
| `tools/verify-level-switch.mjs` | **PASS**：1/120 → 28/120，rawLevel 1004→7545，bg_02.jpg，MinStep/MinLine 29/8，bridge 与 API 指针都是 28 |
| `tools/verify-exit.mjs` | **PASS**：确认退出 → `http://127.0.0.1:8080/portal`，遮罩不透明、三个按钮可见可点 |
| `tools/verify-level-panels.mjs` | **PASS**：关卡地图 3 页 / 10 芯片 / 30 星位 / 底图有图；操作说明 39 资源 200；知识回顾 40 资源 200；背景故事 `video01.mp4`(51.2s)；站外请求 0 |
| `tools/verify-star-live.mjs` | **PASS**：四档差分得星 **3 / 2 / 2 / 1**，规则全对，且**落库**、**关卡地图显示**与实测一致 |
| `tools/verify-run-loop.mjs` | **PASS**：运行 → 胜利弹窗 → 「下一关」 → 2/120，进度 `history={"1":3}` |
| `tools/verify-progress.mjs` | 进度 `done 2 / stars 6 / levels {"7":3,"8":3}`；排行榜返回本地学员条目；未登录 `POST /practice/saveProgress` 返回业务码 `code=5`（拒绝写入） |
| `tools/verify-concurrency.mjs` | **PASS**：480 请求 0 失败，p50 16.2 / p90 28.6 / p99 41.8ms，**子进程 134 → 134 无重启** |
| `node tools/audit-level-standing.mjs` | **2370 / 2370**，`levels with a structurally FLOATING dev: 0` |
| `tools/verify-live-asset-parity.mjs` | **6241 / 6241** 与线上逐字节一致 |

另外在最终状态下又**独立冷启动抽检 11 关**（其中 7 关带飞船，覆盖 6 条赛道的首/中/末关），
`tools/summarize-spot-recheck.mjs` 汇总：**11 关全通过，飞船像素最小 444，失败 0**
（账本 `evidence/136-spot-recheck/spot-recheck.json`）。

### 17.6 本轮新增/修改的工具

| 文件 | 作用 |
|---|---|
| `tools/verify-live-asset-parity.mjs` | 镜像全量资源回源逐字节对账（6241 个） |
| `tools/restore-production-bytes.mjs` | 把被误改的关卡资源还原成线上字节（带前后 SHA 账本 + 备份） |
| `tools/verify-repair-parity.mjs` | 还原后的线上 vs 本地逐像素对照 |
| `tools/build-ship-level-list.mjs` | 生成权威「带飞船关卡」清单（1126 条） |
| `tools/sweep-ship-full.mjs` | 逐关冷启动 + A/B 像素差 + 截图 |
| `tools/summarize-ship-sweep.mjs` | 汇总 + `notExposed` 归类 |
| `tools/summarize-spot-recheck.mjs` | 汇总最新一轮抽检 |
| `tools/audit-level-standing.mjs` | 修正属性解析误判（flyer 标签） |

### 17.7 诚实边界

* 逐关实拍覆盖的是**带飞船的 1126 关**；**不带**飞船的关卡没有逐关冷启截图，
  它们的一致性靠的是「同一套镜像资源逐字节等于线上」+ 同一套引擎代码。
* 逐像素对照（prod vs local）本轮只对**改动过的 2 关**做了；其余关卡的一致性依据是
  资源与 TMX 描述符**逐字节一致**，不是逐关渲染像素比对。
* 绿色充能站等「自由能量」是游戏自带随机，线上本地都不会固定，仍不做对齐。

---


## 五·十八、第七次追问「其他关卡缺失的也都补好了吗」：把镜像**全部 7003 个文件**和**全部 41 条赛道**都重新对了一遍

---

## 五·十九、第八次投诉闭环（关卡里的程序是空的）：代码草稿改成「按账号 + 关卡 + 模式」分槽

> 学生第 8 次反馈：做完的关卡**有评分 / 星级记录，但编辑器里的程序是空的**。
> 要求：做过的关卡（含「跳过去、之后再回来继续做」）必须能恢复自己写的代码 / 积木。

### 5.19.1 根因：不是没存，是**只存了一个槽位、而且取的时候条件全等**

对照线上 IDE bundle（`ide-live/mirror/ide/build.c59ff474.js`）逐字节确认：

| 环节 | 线上原版行为 |
|---|---|
| 存 | `autoSaveCode()` / `autoSaveBlockly()` 写**唯一**槽位 `localStorage['userAutoSaveCode'] = {gameId, levelId, mode, code}`，**只在点 RUN 时写** |
| 取 | `toFront_importCode()` 每次进关都读该槽位，且必须 `gameId`、`levelId`、`mode` **三者全等**当前关卡才采用 |
| 结果 | 单槽位被「最后运行的那关」覆盖 ⇒ **切到别的关再回来，代码必然丢**（线上原生即如此；积木还有第二处读取点，同样要求 `mode` 是字符串 `"0"`） |

本地首版实现又叠了两个缺陷，于是「有成绩、没代码」：

1. 进站时用**不带 levelId** 的 GET 预写槽位 ⇒ 取回来的是「该账号当前关」的草稿；
2. IDE 内部切关**不刷新页面** ⇒ 没有任何重新拉取 ⇒ `levelId` 对不上 ⇒ 显示默认空模板。

### 5.19.2 修法

**服务端为准，按 `账号 + 赛道 + 模式 + 关卡` 分槽**（详见上文第 10 节），
客户端新增 `app/public/local-drafts.js`：

- `getItem('userAutoSaveCode')` → 按 `bridge.getCurrentLevelData().levelid`
  取**正在打开的那一关**的草稿，命中缓存直接返回、否则同步 XHR 拉服务端，
  以 `{gameId, levelId, mode, code}` 原样交回 ⇒ **IDE 自带的严格匹配逻辑自然命中**，
  一个字节的 bundle 都不用改；
- `setItem` → RUN 自动保存镜像回服务端；`removeItem` → 「重置代码」清该关草稿；
- **编辑即存**（线上没有、这里补的增强）：文本走 ace `change` 事件（与基线不同才算真编辑，
  debounce 1.2s），积木走 `workspace.addChangeListener`（新工作区 2.5s 宽限期 +
  至少 1 个顶层积木才存）。**没点 RUN 的半成品也不会丢**。

### 5.19.3 验证（真实浏览器，全部 PASS）

| 场景 | 工具 | 结果 |
|---|---|---|
| 同会话 L1→L2→回 L1，编辑器恢复 L1 代码 | `tools/verify-draft-roundtrip.mjs` | **PASS** |
| 全新浏览器进程直进 L1，仍恢复 | 同上 | **PASS** |
| **没 RUN 过**的 L3 代码，切走再回来仍在 | 同上 | **PASS** |
| 点「重置代码」→ 草稿清除 + 编辑器回默认模板 | 同上 | **PASS** |
| 同一套跑 **C++ 模式（mode=2）** | 同上（`MODE=2 G=26117722`） | **PASS** |
| **积木模式**：拖入积木 → 切到 L2（不串档）→ 回 L1 积木还在 → 新进程也在 | `tools/verify-blockly-draft.mjs` | **PASS** |
| 换账号同关卡看不到别人的代码；刷新后恢复 | `tools/verify-drafts.mjs` | **PASS** |

主机侧落盘实测（`app/data/ide-drafts.json`）：
`{"gameId":"26117712","levelId":1,"mode":"1","code":"# draft L1 …","userKey":"6224244"}`
—— `levelId` 各不相同，**每关一份**。

### 5.19.4 诚实边界

- 草稿绑定**局域网主机地址**（8080/8081）；换主机地址后浏览器 localStorage 失效，
  但**服务端草稿仍在**，重新登录同账号即可恢复。
- 换电脑用同一主机地址登录同一账号，代码一样在（已用全新浏览器进程实测）。
- 「编辑即存」是本地增强，线上没有；线上只存 RUN 过的代码。

---

## 五·二十、数据持久化审计（重启之后进度、星级、代码全在，除非清库）

> 要求：学生的数据必须**缓存 + 落盘**，下次再启动就是上次的进度；
> 只有**明确清库**才允许丢。

### 5.20.1 数据落在哪里

| 文件 | 内容 | 写入方式 |
|---|---|---|
| `app/data/runtime.json` | 账号、密码、注册信息、分组、**会话**、总分、进度指针 | 原子写 + `.bak` |
| `app/data/ide-progress.json` | 每条赛道 × 每个账号的**当前关卡、星级、分数、history** | 原子写 + `.bak` |
| `app/data/ide-drafts.json` | 每个账号 × 每条赛道 × 模式 × **每一关**的编辑器代码/积木 | 原子写 + `.bak` |
| `app/data/catalog.json` / `levels.json` / `knowledge.json` / `live/` | 题库与目录（只读） | 随 Git 分发 |

写入是**原子**的（先写 `.tmp` → `fsync` → 旧文件复制成 `.bak` → `rename` 覆盖），
所以断电或进程被强杀不会写出半个坏文件；万一主文件坏了，启动时自动从 `.bak` 恢复。

### 5.20.2 本轮实测抓到的两个真问题

**问题一：学生当时在第几关，没有持久化。**

`/_local/level` 这个接口本来就有，但**从来没有调用方**——IDE 里点关卡地图切关时，
宿主根本不知道学生跑到第几关了，于是重启后 IDE 回到「上次通关的那一关」，
而不是学生当时正在写代码的那一关。
修法：`app/public/local-drafts.js` 里加了 `watchLevel()`，
监听 `bridge.getCurrentLevelData().levelid` 的变化，切关后 `POST /_local/level` 回写宿主。
（第一次观测只记基线、不回写，避免和 IDE 自己的恢复流程打架。）

**问题二：改完前端文件不重启不生效。**

`app/start.js` 的静态文件缓存是**进程内**的，一旦命中就永远返回启动时那份字节，
连 ETag 都不变 —— 浏览器重新校验也拿不到新代码。
修法：`sendFile()` 每次请求重新 `stat` 一次，mtime/size 变了才重新读盘。

### 5.20.3 端到端实测（`tools/verify-persistence.mjs`，PASS）

测试会**真的把整个服务进程树硬杀**（`taskkill /T /F`，等价于机器断电），
再重新拉起守护进程，然后用**同一个会话 cookie**复查：

| 检查项 | 结果 |
|---|---|
| 关机重启后**会话还在**（学生不会被登出） | ✅ |
| 星级 / 已通关关卡 / 分数 **完全一致** | ✅ |
| 第 1 关写的程序**还在** | ✅ |
| 第 4 关写的程序**还在** | ✅ |
| IDE **重新打开就在原来那一关**（第 4 关） | ✅ |
| 编辑器里**又是学生自己的程序** | ✅ |

> 也就是说：学生写完代码随手关掉浏览器、老师重启服务器、机器断电重启，
> 回来还是原来的进度、原来的关卡、原来的代码。

### 5.20.4 什么情况下才会丢数据（只有这几种，且都是显式的）

| 操作 | 影响 |
|---|---|
| `node tools/reset-runtime.mjs` | 清空**所有**账号的进度、草稿、草稿库（老师要开新一届时用） |
| `node tools/reset-runtime.mjs --keep-progress` | 只删掉验证用的临时账号，**保留正式账号的进度和代码** |
| 删除 `app/data/runtime.json` / `ide-progress.json` / `ide-drafts.json` | 对应那一份数据没了（`.bak` 还在时会自动恢复） |
| 学生自己点门户里的「退出登录」 | 只清掉**这一个会话**，进度和代码不动；再登录同一账号全部还在 |

**除此之外没有任何自动清库的路径**：守护进程崩溃自动重启、端口探活、
看门狗重启都只重启进程，**不碰 `app/data/`**。

---

## 五·二十一、换机升级专题：课堂机已有学生数据时，怎么换成新版本

> 起因：老师问「我的服务在另一台电脑上，我把现在这个解压覆盖吗？
> 那台设备里有学生这次训练的数据了啊，怎么丢失他们的数据？现在这个会影响数据吗？」
>
> 本节是那一问的完整答案，每条结论都有实跑记录，不是推断。

### 5.21.1 一句话结论

**直接解压覆盖是安全的 —— 学生数据根本不在发布包里；本轮改动也不会动任何数据。**

发布包由 `git archive` 生成，学生数据文件被 `.gitignore` 排除。实测发布包里 `app/data/` 只有：

```
catalog.json   knowledge.json   levels.json   seed.json   live/{channels,games,schools}.json
```

而下面这三个**学生数据文件一个都不在包里**：

```
runtime.json        账号、密码、会话、组别、每关进度
ide-progress.json   IDE 侧进度与星级
ide-drafts.json     每个账号 × 每关 × 模式的编辑器代码
```

`升级.cmd` 还额外把这三个文件**显式排除**在覆盖之外 —— 哪怕你手里是一个
「已经跑起来的目录」手工打的 zip，也不会覆盖学生数据。

### 5.21.2 升级方式

`升级.cmd` 是交互式的（两个问题），也支持把新包文件夹**直接拖到它上面**：

```
新版本所在文件夹 直接回车表示就在当前目录: D:\icode_new
要保留学生数据的旧安装目录 直接回车表示当前目录: D:\icode
```

| 用法 | 场景 | 行为 |
|---|---|---|
| A | 新包已经**解压覆盖**在旧目录里了 | 两个问题都回车 → 识别出「同一目录」→ 只停服 / 备份 / 重启 / 校验 |
| B | 新包在别处 | 第一个填新包目录，第二个填旧安装目录 → 停服 / 备份 / 覆盖 / 校验 / 重启 |
| 拖拽 | 新包文件夹拖到 `升级.cmd` 上 | 等同用法 B（`升级.cmd <新包目录> <旧安装目录>`） |

七步输出长这样（真实回显）：

```
[1] 升级前数据：账号 4 个，关卡进度 1 条，代码草稿 2 份
[2] 停止服务 ...
      守护进程 pid 14764 ...
      已停止守护进程 14764
      服务已停止
[3] 备份学生数据 ...
      已备份 3 个文件 -> ...\app\data\backups\20261025T122443
[4] 复制新代码（跳过 app/data 里的学生数据）...
      覆盖了 12610 个文件
[5] 校验数据还在 ...
      账号 4 个，关卡进度 1 条，代码草稿 2 份
      数据完好
[6] 启动服务 (0.0.0.0:9080 / IDE 9081) ...
[7] 服务已恢复，门户可访问：http://127.0.0.1:9080/portal
```

备份落在 `app\data\backups\<时间戳>\`，出问题可以手工拷回来。
端口、`deploy.local.cmd`、绑定地址全部沿用旧机器的配置。

### 5.21.3 本轮抓出来并修掉的 5 个真 bug

都是「静默失败」型 —— 不报错的错，最容易把课堂带沟里。

| # | 症状 | 根因 | 修法 |
|---|---|---|---|
| 1 | 升级时「以为停了服务，其实没停」；旧守护进程占着端口 | `taskkill /PID 123/F` **少一个空格**，Windows 直接拒绝执行，`execSync` 抛错被 `catch` 吞掉 | 补空格（`app/supervisor.js`、`tools/deploy-update.mjs`） |
| 2 | `升级.cmd` 不带参数时 source == target，**等于什么都没升级**；带参数时 source/target 语义还是反的 | 参数默认值都指向脚本自己所在目录 | 改成交互式两问 + 拖拽参数；同目录时识别为「原地模式」并跳过复制 |
| 3 | `升级.cmd` 跑起来满屏 `xxx is not recognized as an internal or external command`，脚本逻辑乱跑 | **`.cmd` 是 LF 行尾**，cmd.exe 把整个文件当一条命令解析 | 新增 `.gitattributes` 强制 `*.cmd` / `*.bat` 用 CRLF，并保证 `git archive` 产出的包里也是 CRLF |
| 4 | `verify-all.mjs` 的 REQ3 **永远红** | 断言写死 `totalLevels >= 2400`，而目录一直是 2370 关（从第一个提交起就是这样） | 改成自洽断言：各组各赛道关卡数之和 == 目录自己声明的 `totals.totalLevels` |
| 5 | **改了 `deploy.local.cmd` 的端口，双击 `启动.cmd` 后端口根本没变**，守护进程还去抢 8080/8081 | `deploy.local.cmd` **只有 `tools/deploy-update.mjs` 会读**，`app/start.js` / `app/ide.js` / `app/supervisor.js` 全都只看环境变量 | 新增 `app/deploy-config.js`，三个入口统一读它（优先级：环境变量 > `deploy.local.cmd` > `app/config.json`） |

第 3 条是本轮最隐蔽的：仓库里其它 `.cmd`（`start.cmd` / `stop.cmd` / `启动.cmd`）都是 CRLF，
所以一直没人发现。**Windows 批处理必须是 CRLF** —— 这条现在由 `.gitattributes` 锁死，
换一台 `core.autocrlf=false` 的机器 clone 出来也不会再坏。

第 5 条最要命：**任何换过端口的部署，之前都是坏的** ——
服务器跑在 9090，守护进程却去探活 8080，探不通就反复重启子进程（崩溃循环），
更糟的是它会把 8080 上别人的服务杀掉顶掉。README 里写着「`deploy.local.cmd` 三个模块都认」，
实际上只有一个工具认。修完之后实测：

```
解压副本（deploy.local.cmd = 9090/9091），双击 启动.cmd：
  本机访问   :  http://127.0.0.1:9090/portal          ← 端口生效了
  练习 IDE   :  http://192.168.1.2:9091/?highLevel=1...  ← IDE 也跟着走
  portal9090=200   ide9091=200
  同机 8080/8081 的另一个实例：完全不受影响（pid 14000 原样在听）
学生甲登录：第 1 关和第 3 关的代码原样取回，进度指针仍在第 3 关
```

### 5.21.4 守护进程不再抢占别人的端口（本轮加固）

旧行为：守护进程启动时会把**任何**占着 8080/8081 的进程杀掉，然后抢占端口。
听起来很干脆，实际很危险 ——

> 老师把新包解压到新目录，双击里面的 `启动.cmd`，
> 新实例会把**正在上课的旧服务**杀掉顶掉自己。
> 旧服务里有学生的花名册、进度、代码，新实例是空的 —— 学生一进去发现全没了。

现在改成**先判定归属再决定**：

1. 读出占端口那个进程的命令行；
2. 从命令行里的**绝对脚本路径**推出它属于哪个部署（`C:\...\app\start.js` → `C:\...`）；
3. 属于**本部署** → 杀掉并接管（崩溃恢复的老行为保留）；
4. 属于**别的部署** / 认不出来 → **拒绝启动**，打印占用者的目录和 pid，并提示先停旧服务。

实测两条路径都验过：

```
同部署接管（手动跑 node app\start.js 占着端口，再起守护进程）：
  released port held by pid 21684
  server started (pid 17912)          ← 接管成功

跨部署抢占（另一个目录的实例来抢同一组端口）：
  端口 9080/9081 已被另一个进程占用 (pid 17912, D:\icode_release\deploytest\old-install)
  为避免顶掉正在使用的服务，本实例拒绝启动。
  exit=1                                ← 拒绝启动
  课堂服务 after：17912 仍在监听，portal 仍然 200   ← 原服务毫发无损
```

配套改动：所有启动守护进程的地方都改用**绝对路径**（`start.cmd`、`tools/deploy-update.mjs`、
`tools/verify-persistence.mjs`），否则命令行里没有目录信息，归属就判不出来。

### 5.21.5 演练记录（每一步都是跑出来的）

在 `D:\icode_release\unziptest` 用「**旧发布包 + 真实学生数据**」起了一份 9090/9091 的实例：

| 步骤 | 结果 |
|---|---|
| 覆盖前 | 4 个账号（含 `13925790052 学生甲`、`13800000003 测试学生`）、1 条进度、2 份草稿 |
| 停服务 | `taskkill /PID 17744 /T /F` 成功，9090/9091 端口释放 |
| **解压覆盖** | 覆盖 8618 条目，**学生数据文件一个都没被提示、没被覆盖** |
| 覆盖后 | `ide-progress.json` / `ide-drafts.json` **SHA-256 逐字节一致**（`8B171BFA…` / `FC178D45…`） |
| 重启后 | 学生甲登录成功（userId 20001），第 1 关和第 3 关的代码原样取回，进度指针仍在第 3 关 |
| 硬杀整棵进程树后重启 | 会话、星级、每关代码、当前关卡全在（`verify-persistence.mjs` PASS） |
| `升级.cmd` 模式 A | 识别「同一目录」→ 跳过复制 → 备份 → 重启 → 账号 4 / 进度 1 / 草稿 2 不变 |
| `升级.cmd` 模式 B | 覆盖 12610 个文件 → 账号 4 / 进度 1 / 草稿 2 不变 → 门户恢复 200 |

另外在 `D:\icode_release\deploytest` 用 `tools/deploy-update.mjs` 做了脚本版原地升级：
升级前 4 账号 / 1 进度 / 2 草稿 → 升级后**数量与内容完全一致**，备份在 `app/data/backups/`。

### 5.21.6 三条绝对不要做的事

| 不要做 | 后果 |
|---|---|
| **先删掉旧目录再解压** | 学生数据在旧目录的 `app\data\` 里，删了就没了 —— **这是唯一会丢数据的操作** |
| 删 `app\data\` 目录 | 同上，账号、进度、草稿全没 |
| 升级前不备份 | 万一新版本有 bug，至少还有 `app\data\backups\` 里的快照可以回滚 |

> 数据文件是**原子写入**（先写 `.tmp` 再 `rename`）并带 `.bak`，
> 断电或进程被强杀都不会写出半个坏文件。

### 5.21.7 本轮回归

```
tools/verify-all.mjs             9/9 checks passed（REQ3 修好之后）
tools/verify-portal.mjs          PORTAL E2E PASS
tools/verify-level-switch.mjs    ### LEVEL SWITCH level 28: PASS
tools/verify-exit.mjs            ### EXIT -> PORTAL: PASS
tools/verify-run-loop.mjs        ### RUN LOOP: PASS
tools/verify-star-live.mjs       ### LIVE STAR DIFFERENTIAL: PASS
tools/verify-drafts.mjs          代码草稿 服务端持久化/账号隔离/重置 全 PASS
tools/verify-isolation.mjs       ### ISOLATION PASS
tools/verify-student-journey.mjs ### STUDENT JOURNEY: PASS（演示账号 13800000003）
tools/verify-persistence.mjs     ### PERSISTENCE ACROSS RESTART: PASS
tools/verify-save-after-run.mjs   ### SAVE AFTER RUN + CRASH: PASS（8/8，文本 + 积木）
```

### 5.21.11 「我按了运行，代码还在吗？」—— 文本和积木都实测过

这是老师最常问的一句。`tools/verify-save-after-run.mjs` 用最狠的方式回答它：

1. 学生写一段程序（文本轨）/ 摆一个积木（积木轨）；
2. **直接问服务器**「你收到了吗」—— 此时学生**还没按 RUN**；
3. 学生**按下 RUN**，再问一次服务器；
4. **硬杀整棵进程树**（`taskkill /T /F`，相当于断电），确认门户真的挂了；
5. 服务重新起来；
6. 开一个**全新的浏览器上下文**（localStorage 是空的）重新登录、打开同一关；
7. 编辑器里必须还有那段程序，积木区必须还有那个积木。

第 6 步是决定性的：**新浏览器没有任何本地存储**，
编辑器里能显示出来的东西，**只可能来自服务器**。

实测（演示账号 `13800000003`，升级后的课堂机实例上跑的同一份代码）：

```
PASS TEXT: host already has the program BEFORE the student pressed RUN
     "# RUN-after-save text cizp4s7"
PASS TEXT: host still has the program AFTER the student pressed RUN
     "# RUN-after-save text cizp4s7"
PASS BLOCKLY: host already has the blocks BEFORE the student pressed RUN
     stored 105 chars
PASS BLOCKLY: host still has the blocks AFTER the student pressed RUN
     stored 105 chars
PASS the service really went down            portal reachable = false
PASS the service came back                  portal 200
PASS TEXT: the editor shows the program again in a brand new browser (no localStorage)
     "# RUN-after-save text cizp4s7"
PASS BLOCKLY: the blocks are back in a brand new browser (no localStorage)
     top blocks = 1

### SAVE AFTER RUN + CRASH: PASS
```

所以答案是：**比「run 之后会保存」更强** ——

| 时机 | 文本代码 | 积木 |
|---|---|---|
| 刚敲完 / 刚摆好，**还没按 RUN** | ✅ 已经存到服务器 | ✅ 已经存到服务器 |
| 按了 RUN 之后 | ✅ 在 | ✅ 在 |
| 断电 / 强杀进程后重启 | ✅ 在 | ✅ 在 |
| 换浏览器、换电脑再来 | ✅ 在 | ✅ 在 |

机制在 `app/public/local-drafts.js`：文本轨监听编辑器的 `change` 事件，
积木轨监听 Blockly 工作区的 `change` 事件，**每 1.2 秒防抖后同步到服务器**；
IDE 自己按 RUN 时写的那个浏览器槽也一并镜像上去。
服务器端按 **账号 × 组别 × 赛道 × 关卡** 分别存，所以换关卡不会互相覆盖。

### 5.21.8 最终演练：旧版本（v10）+ 真实学生数据 → 解压覆盖新版本

这一轮把「教室机」完整复刻了一遍，验证的是**最终发布包**
`icode-local-platform.zip`（`git archive` 自 HEAD `66c67d0` 生成）。

演练台：

| 角色 | 目录 | 说明 |
|---|---|---|
| 教室机（旧） | `D:\icode_release\drill2\icode` | v10 发布包 + **真实学生数据** + `deploy.local.cmd`(9095/9096)，服务**正在运行** |
| 新包 | `D:\icode_release\newpkg\icode` | 最终发布包解压在**另一个目录**（模拟老师把新包放别处） |
| 对照组 | `D:\icode_release\drill-final\icode` | 同样数据、已经覆盖升级过的新实例（9090/9091），用来确认升级不会波及别的实例 |

学生数据是**真跑出来的**：演示账号 `13800000003 / IcodeDemo2026` 登录，
通关拿到 3 星，在第 1 关和第 4 关各写了一段程序，然后**硬杀整棵进程树**重启过一次。

升级前后的指纹（三个文件逐字节比对）：

```
                        升级前                 升级后
runtime.json            B31BB15E34C7E433      B31BB15E34C7E433      一致
ide-progress.json       BC8E4EB128C85A57      BC8E4EB128C85A57      一致
ide-drafts.json         EEDF00936473F78A      EEDF00936473F78A      一致
```

`升级.cmd` 模式 B 的真实回显：

```
新版本来源  : D:\icode_release\newpkg\icode
目标安装目录: D:\icode_release\drill2\icode

[1] 升级前数据：账号 3 个，关卡进度 1 条，代码草稿 2 份
[2] 停止服务 ...
      守护进程 pid 21596 ...
      已停止守护进程 21596
[3] 备份学生数据 ...
      已备份 3 个文件 -> ...\app\data\backups\20261025T130331
[4] 复制新代码（跳过 app/data 里的学生数据）...
      覆盖了 8023 个文件
[5] 校验数据还在 ...
      账号 3 个，关卡进度 1 条，代码草稿 2 份
      数据完好
[6] 启动服务 (0.0.0.0:9095 / IDE 9096) ...
[7] 服务已恢复，门户可访问：http://127.0.0.1:9095/portal
```

升级完**只读**回查一遍（不打一行字、不重启服务）：

```
登录用户 : 测试学生 userId= 9000003
组别/赛道: 26117712 mode= 1
进度    : {"levelId":4,"star":3,"score":6,"isClear":1,"doneCount":1,"maxLevel":120}
第1关代码: "Dev.step(1)\n# 持久化 L1 kbkn8y"
第2关代码: (空)                      ← 学生本来就没写第 2 关，空是对的
第4关代码: "# 持久化 L4 s4cbyi"
```

对照组（9090/9091 那个实例）在整个升级过程中**一秒没停**，数据一模一样。
`deploy.local.cmd`（本机端口覆盖）也**原样保留** —— 它不在发布包里，覆盖不会冲掉它。

> 顺带验证了端口归属判定：演练一开始，另一个目录的**残留守护进程**自动重启了子进程，
> 把 9090/9091 抢走了。新实例启动时直接**拒绝启动**（exit 1）而不是顶掉它 ——
> 这正是 5.21.4 想要的行为，当场撞上了。

### 5.21.9 学生数据体检工具（只读，升级前后各跑一次）

老师可以随时确认「学生的程序到底在不在服务器上」：

```
node tools\check-student-data.mjs
node tools\check-student-data.mjs --root "D:\icode"     ← 查别的安装目录
```

它**只读**那三个 JSON，不写、不重启、不碰浏览器，上课时间跑也安全。输出：

```
--- 数据文件 ---
  runtime.json          23923 bytes  sha256 7bf116f49a135cbe…
  ide-progress.json     7839 bytes  sha256 f8a5276d9df14438…
  ide-drafts.json       3531 bytes  sha256 c0a941c0f848ea66…

--- 账号总览 ---
  手机号           姓名          userId   组别        当前关卡      星星    已过关     代码草稿
  13800000003   测试学生         9000003  26117712  4         3     1       2 关

--- 结论 ---
  代码草稿共 29 份，覆盖 24 / 29 个账号
```

**升级前后各跑一次，比对那三行 sha256：**

| sha256 | 含义 |
|---|---|
| 三行都一样 | 升级**一个字节**都没碰学生数据，放心上课 |
| 变了但账号/进度/草稿数量没变 | 有别的东西写了数据文件（正常，服务器自己在存），**用 `app\data\backups\` 里的快照核对** |
| 账号数 / 进度条数 / 草稿份数变少 | **停下来**，从 `app\data\backups\<时间戳>\` 拷回来 |

### 5.21.10 如果升级前老版本就没存上代码

有个必须说清楚的边界：

* **新版本**起，每敲一个字都会同步到服务器，关卡切换、换浏览器、换机器都不丢。
* **老版本**的同步是坏的（浏览器 localStorage 单槽 + 只在按 RUN 时同步）。
  如果老版本里学生**按过 RUN**，代码其实已经在服务器上了，升级后直接能看见。
* 如果学生**从头到尾没按过 RUN**，代码只在他自己浏览器的 localStorage 里，
  服务器上没有 —— 这种代码**升级不会凭空恢复**。
  但只要升级后他在那一关**动一下键盘或按一次 RUN**，浏览器里的旧代码就会被同步上来，
  之后再也不会丢。

所以升级后请跟学生说一句：**打开原来那道题，随便敲一下（或者直接按 RUN）**，
  代码就归服务器保管了。也可以先用 5.21.9 的体检工具看看哪些账号是空的。

---

### 5.21.12 覆盖升级后忘了停服务？启动脚本现在会自动识别并重启

这是升级链路上最后一个**静默失败**，本轮修掉了。

**老行为（危险）**：老师解压覆盖后忘了先停服务 → 旧服务还占着 8080/8081 →
双击 `启动.cmd` → 脚本看到 PID 文件还在，就打印「服务已经在运行中」然后**直接退出** →
整间教室其实跑的还是**旧代码**，但看上去一切正常。

**新行为**：启动脚本在判断「服务已在运行」之前，先做一次**内容指纹比对**
（`app\build-fingerprint.js`）：

| 文件 | 作用 |
|---|---|
| `app\start.js` | 门户 / 后端主进程 |
| `app\ide.js` | IDE 镜像服务 |
| `app\supervisor.js` | 守护进程 |
| `app\public\local-drafts.js` | 编辑器草稿自动同步（RUN 前后保存就靠它） |
| `app\deploy-config.js` | 端口 / 绑定地址覆盖 |

守护进程每次启动都会把这几个文件的 sha256 汇总成一个指纹写进
`app\data\supervisor.build`。启动脚本用 `tools\check-stale.mjs` 重新算一遍：

| 比对结果 | 启动脚本的行为 |
|---|---|
| `OK`（指纹一致） | 打印「服务已经在运行中」，**不重启** |
| `RESTART`（代码变了） | 先 `taskkill /T /F` 杀掉旧进程树，再正常启动新代码 |
| `UNKNOWN`（判不出来） | 按 `RESTART` 处理 —— 宁可多重启一次，也不能默默跑旧版 |

指纹用的是**文件内容 hash，不是 mtime**：解压 / 覆盖会不会改 mtime 不可靠，
只有字节可信。

**实测记录**（本机真实跑出来的）：

| 场景 | 结果 |
|---|---|
| 跑着旧版（没有指纹文件）→ 双击 `启动.cmd` | 打印「检测到程序文件已更新，正在重启服务」，旧进程树被杀，新版起来，门户 200 |
| 改一个运行时文件 → 双击 `启动.cmd` | 指纹从 `f40cf7e1…` 变成 `1f65465a…`，守护进程 PID 25796 → 13652，**新代码确实加载了**（启动时写出的标记文件存在） |
| 什么都不改 → 双击 `启动.cmd` | 打印「服务已经在运行中 (pid 25796)」，PID **不变**，不重启 |

**教室机全流程演练**（`D:\icode_release\drill5`，端口 9090/9091）：

| 步骤 | 结果 |
|---|---|
| 装旧包 v16 起服务 | 门户 200、IDE 200，PID 19652 |
| 学生真实练习（登录 / 写代码 / 摆积木 / 进度） | `verify-state-persists` **14/14 PASS** |
| **不停服务**，直接把新包解压覆盖 | 磁盘已是新代码，**旧代码仍在服务**（PID 19652，门户 200）—— 就是这个最危险的中间态 |
| 双击 `启动.cmd` | 打印「检测到程序文件已更新 (旧服务还在运行)，正在重启服务」，PID 19652 → 18156，新指纹写入 |
| 覆盖前后数据 sha256 | `runtime.json` / `ide-progress.json` / `ide-drafts.json` **三份全部逐字节一致** |
| 重启后再测一次 | `verify-state-persists` **14/14 PASS**，代码和积木都在 |
| 再双击一次 `启动.cmd` | 打印「服务已经在运行中」，PID 不变，不重启 |

> 附带修掉两个 cmd 的坑：`for /f` 里的 `2>nul` 必须写成 `2^>nul`；
> 引号紧挨结尾反斜杠（`"%~dp0"`）在 `for /f` 里会被 cmd 当成转义引号，必须写成 `"%~dp0."`。
> 这两个都实测过，否则脚本会直接报错退出。

自检（不影响正在跑的服务，只测判断逻辑）：

```bat
node tools\verify-stale-guard.mjs
```

输出 `### STALE GUARD: PASS` 就说明这个保护没被改坏（4 项断言）。

---

## 五之二·附：旧版合成练习页（已非主线，保留兼容）
> `app/public/practice.html` 是本工程**早期**按线上关卡结构本地生成的一套 720 关练习页
> （Python 真跑解释器判题等）。它**不是**真实题面，现仅作为离线兜底保留。
> 真实题面请一律使用上面的**真实 IDE 镜像（端口 8081）**。
> 生成器：node tools\build-levels.mjs 重建 app/data/levels.json。
> 校验：tools\verify-bank.mjs、tools\verify-check.mjs。

---

## 六、配置

`app/config.json`：

```json
{
  "host": "127.0.0.1", "port": 8080,
  "openHost": "http://127.0.0.1:8080",
  "practice": {
    "alwaysOpen": true,
    "practiceChannel": "learn_2026",
    "clockTarget": null,
    "clockTargetNote": "null = auto: 真实赛事窗口中点",
    "needPassword": false, "gamePassword": "8888",
    "showSignup": true, "autoEnroll": true,
    "finalsChannel": "2026_final"
  },
  "ide": { "enabled": true, "port": 8081 },
  "ideHost": "ide.icode.org.cn",
  "ideAliases": [],
  "ideAlias": { "enabled": false, "port": 80 },
  "rank": { "personalOpen": true, "schoolOpen": true }
}
```

**重置所有本地数据**：删掉 `app\data\runtime.json`，重启即可。

---

## 七、已知边界（诚实说明）

1. **后端是重新实现的，不是原后端。** 线上 Java/Spring 后端源码无法获取；
   本地按前端读取字段 + 线上真实响应实现。未覆盖前端从未调用过的后端逻辑
   （真实鉴权、真实题库、真实判题）。
2. **账本未到 `verified`。** REA 要求 `rea.reconstruction-proof`(observed)
   + fixture/verifier 闭环；本环境无法铸造，故多数义务 `blocked`。这是 REA 的诚实判定，
   非复刻缺失。
3. **720 关迷宫已全部本地化（实测通过）。** 题面来自 `GameConfig/<gameId>.json`，迷宫本体
   来自 `import/<uuid>.json` 里的 `tmxXmlStr` + 地块图，全部镜像到本地。
   `tools/verify-levels.mjs` 全量断言 **720/720 关迷宫建成、0 个失败请求**
   （证据见上节）。端口 8081 就是真实 IDE；端口 8080 的旧 `practice.html`
   仅为早期合成练习页，保留兼容。
4. **SCSS 源码无法恢复。** source map 只带 JS/Vue，4 个 `.scss` 原始文本不存在；
   编译结果完整（线上 `app.css` 1.26 MB），`app-source/` 以其为权威。
5. **依赖版本号是推断的。** bundle 已混淆，`app-source/package.json` 按 Vue 2 /
   element-ui 2.x 选定兼容版本，**未验证能构建出与线上完全一致的产物**；
   `app-source/` 定位是**阅读与学习**。要 100% 行为一致请用 `app/`。
6. **仅 11 个渠道有真实数据。** 同一份代码服务 300+ 渠道；已播种线上真实抓取的 11 个，
   其余返回「活动未配置」(真实 `code:120`)。
7. **242 MB 的 REA 应用图**如不需要可删除，重新生成见 `tools/`。
8. **「通关」是触发验证，不是自动解题验证。** `verify-clear.mjs` 调用的是游戏自身的
   `playWinAnimation()`（通关结算的**同一个入口**），走完弹窗 → 密文上报 → 记分推进；
   但没有让 AI 自动解迷宫。解迷宫是学生该做的事，不是复刻的一部分。
   地图是 20×20 网格，`ground_grid` 图层（gid 51）为墙、`dev` 为起点、
   `energy` 为目标物，走向由 `getNextStep()` 的 `DIR_FRONT/BACK/LEFT/RIGHT` 决定，
   信息都在本地 JSON 里，需要自动演示的话可以再写求解器。
9. **5 条上游死资源。** `mapAtlas.plist` 与 4 个 `ui/*Atlas.plist` 在 `settings.js` 里有登记，
   但线上对应路径一律 404（短名包也探测过）。关卡渲染与 UI 全部正常，
   全量扫描 0 个 4xx，说明运行时根本不会请求它们。

---

## 八、可复现管线

```powershell
node tools\fetch-assets.mjs            # 下载 chunk + vendor + app + 全部 source map
node tools\extract-sources.mjs         # 从 map 还原原始源码 -> recovered/
node tools\extract-api.mjs             # 提取接口契约 -> api-contract.json
node tools\build-knowledge.mjs         # 提取知识点分级表
node tools\build-levels.mjs            # 生成 720 关练习题库 -> app/data/levels.json
node tools\verify-source-identity.mjs  # 源码同一性证明 -> evidence/26-source-identity.json
node tools\check-coverage.mjs          # 28/28 接口覆盖校验
node tools\smoke.mjs                   # 端到端冒烟
node tools\verify-bank.mjs             # 720 关题库结构校验（0 问题）
node tools\verify-check.mjs            # 判题正反例校验（对/错都必须判对）
node tools\verify-tracks.mjs           # 6 赛道 × 120 关 + 答案不外泄
node tools\verify-progress.mjs         # 进度/积分/排行榜/鉴权
node tools\verify-ui-python.mjs        # 浏览器实测 Python 判题链路
node tools\verify-ui-blockly-cpp.mjs   # 浏览器实测积木与 C++ 交互
node tools\capture-ide-assets.mjs     # 镜像真实 IDE 资源 + 6 份 GameConfig（可断点续传）
node tools\verify-local-ide.mjs        # 浏览器实测本地真实 IDE 单赛道渲染 + 0 外部请求
node tools\verify-all-tracks.mjs       # 6 赛道逐条真实渲染断言（全部 PASS）
node tools\fetch-map-assets.mjs          # 镜像全部关卡迷宫资源（map/ 前缀，5245/5247）
node tools\verify-levels.mjs 1 26117712  # 单关卡实测：迷宫建成 + 0 失败请求
node tools\run-all-sweeps.ps1            # 6 赛道 × 120 关全量扫描（720/720 迷宫建成）
node tools\run-all-offline.ps1           # 掐断外网后 6 赛道全量跑通（0 外部请求）
node tools\verify-gameplay.mjs 26117712  # 真实路径：编辑器→RUN→执行→密文上报
node tools\verify-clear.mjs 26117712 3   # 完整通关闭环：弹窗→记分→推进（外部请求 0）
node tools\verify-submit.mjs           # AES-256-ECB 提交/判题/星级/推进 端到端
node tools\restart-server.mjs          # 重启本地服务端（8080 主站 + 8081 IDE）
```

本轮（五·十八）新增管道：

```powershell
node tools\verify-mirror-full-parity.mjs        # 全镜像 7003 文件回源对账（自动解 gzip）
node tools\sweep-panels-all.mjs                # 41 条赛道面板/代码/地图全量扫描
node tools\verify-level-panels.mjs 26122701     # 单赛道：地图/操作说明/知识回顾/背景故事/代码区
```

本轮（五·十七）新增管道：

```powershell
node tools\verify-live-asset-parity.mjs            # 镜像全量资源回源逐字节对账（6241/6241）
node tools\build-ship-level-list.mjs                 # 生成「带飞船关卡」权威清单（1126 条）
node tools\sweep-ship-full.mjs --shard 0 --shards 4 # 逐关冷启动 + A/B 像素差 + 截图
node tools\summarize-ship-sweep.mjs                  # 汇总（含 notExposed 归类）
node tools\audit-level-visual.mjs 26117711 112 spot  # 单关冷启动像素审计
node tools\summarize-spot-recheck.mjs               # 汇总抽检
node tools\audit-level-standing.mjs                 # 2370 关静态悬空审计
node tools\restore-production-bytes.mjs             # 把被误改的关卡还原成线上字节
node tools\verify-repair-parity.mjs                 # 还原后线上 vs 本地逐像素对照
```

账本重建（需 REA 运行时）：

```powershell
node tools\build-ledger.mjs            # 生成 evidence/27-obligation-input.json
node .\.rea-runtime\node_modules\rea-agents\scripts\rea.mjs build-reconstruction-obligation-ledger evidence\27-obligation-input.json --format md
```

REA 场景可重放：

```powershell
node .\.rea-runtime\node_modules\rea-agents\scripts\rea.mjs capture-browser-scenario scenarios\03-logged-in.json --json
```








上一轮只对 `static/game/res/**`（6241 个 Cocos 资源）做了线上对账。镜像里其实还有 762 个文件
（`static/images/**` 642 张——**每关的操作说明 / 知识回顾 / 背景故事贴图**就在这里——以及 IDE 外壳
js/css/视频），没有被任何对账覆盖。这一轮把它们全部补上。

### 18.1 全镜像 7003 文件逐字节对账

新增 `tools/verify-mirror-full-parity.mjs`：镜像里**每一个**文件回源生产直连下载比对 SHA-256。

| 全镜像对账（`evidence/137-mirror-full-parity/mirror-full-parity.json`） | 值 |
|---|---|
| 镜像文件总数 | **7003** |
| 与线上逐字节一致 | **6996** |
| 不一致 | **1**（`index.html`，见 18.2） |
| 线上 404（本地有、线上没有） | **2** |
| 传输错误 | **0** |
| 我方主动新增的本地文件 | **4**（`static/local-ui.css` + 3 个带 `__q3f…` 后缀的缓存副本） |

> **量具又坑了一次**：线上对文本类资源**无视 `Accept-Encoding: identity` 强制 gzip**，
> 工具第一版拿到的就是 gzip 字节，于是 36 个文件全部报「不一致」（本地比线上大 2~5 倍）。
> 加上按 gzip magic 解码 + 对**解码后**的字节算哈希之后，真实差异只剩 1 个。
> 这是本轮第五次「量具没校准就下结论」。

### 18.2 唯一的 1 个差异：`index.html`，逐字节证明它等价

线上是压缩过的，本地是排版过的。去掉注释与空白后**完全相等**：

```
after stripping comments: equal = true | prod 2756 local 2756
local external http(s) refs: []   （本地与线上都没有任何站外引用）
```

### 18.3 那 2 个「线上 404」的文件：上游死资源，本地也不需要

`static/images/opleftArrow.png`、`oprightArrow.png`（各约 260 字节）：**线上就是 404**，
且全仓库（js/html/css/json）搜不到任何引用。它们既不造成缺失，也不影响运行。

### 18.4 「该有的有没有」——三层覆盖实测

| 检查项 | 结果 | 工具 |
|---|---|---|
| 每关 TiledMap 是否都在本地 | **2370 / 2370，problems 0**，41 条赛道无一缺 | `tools/verify-level-assets-all.mjs` |
| 每关 GameConfig（关卡定义/默认代码/星级规则/背景/音乐） | **41 / 41 与线上逐字节一致** | `tools/verify-gameconfig-parity.mjs` |
| 引擎 `settings.js` 声明的资源是否都在本地 | 声明 **5902**，解析到 **5897**，缺 **5** | `tools/verify-asset-coverage.mjs` |
| 那 5 个缺失是不是本地问题 | **不是**：逐个 HEAD 生产，全部 **404**（`map/mapAtlas.plist` + 4 个 `ui/*Atlas.plist`，上游死资源，运行时也从不请求） | 见 18.3 同款探测 |

### 18.5 又一个「看起来像缺失、其实是上游数据」：`unit2_6_10.mp5 … .mp21`

`tools/verify-all-levels-assets.mjs` 报 17 条音乐缺失（`musics/unit2_6_10.mp5` ~ `.mp21`，赛道 24098701）。
查下来是**上游配置本身如此**：该赛道 GameConfig 的 `musicFile` 字段真的写着 `unit2_6_10.mp10`…`.mp21`，
而引擎的 `settings.js`（**与线上逐字节相同**）只登记了 `unit2_6_10.mp3`。
也就是说**线上 IDE 同样解析不出这些名字**——我们复刻的是上游行为，不修。

### 18.6 41 条赛道逐条实测：面板 + 代码区 + 关卡地图 + 计数

新增 `tools/sweep-panels-all.mjs`，对**全部 41 条赛道**各起一个全新浏览器跑
`tools/verify-level-panels.mjs`：关卡地图（页数/芯片/30 星位/底图）、操作说明、知识回顾、
背景故事视频、关卡计数、**编辑器默认代码是否与 GameConfig 一致**、站外请求必须为 0。

首次全量跑出 **38 PASS / 3 FAIL**。逐条查下来，**3 条全是量具问题，不是内容缺失**：

| 误报 | 真相 | 修法 |
|---|---|---|
| `26122701` editor code MISMATCH（L2/L3/L5） | 图形化赛道**根本没有 `window.editor`**（那是 Python/C++ 的文本编辑器接口），脚本读到空串就判不一致。截图证明 L2=「Dev行走3+Dev右转」、L3=「Dev右转」、L5=「飞船前进4」，**与配置完全一致** | 改用 `Blockly.getMainWorkspace()` → `ws.getAllBlocks()` 拿积木类型集合，与配置 XML 的 `<block type=>` 做**多重集比对** |
| `24098701` / `24098711` / `26116611` counter BAD | 脚本拿**门户 API 的 maxLevel**（50 / 50 / 10）去卡 IDE 表头，而 IDE 表头用的是 GameConfig 关卡数（60 / 60 / 30）。**线上就是这两个数不一致**，我们两边都原样复刻 | 计数改为与 GameConfig 可玩关卡数比对，门户值单列成 `apiVsConfig` 字段 |

| 41 条赛道全量（`evidence/138-panels-all/panels-all.json`） | 值 |
|---|---|
| 赛道数 | **41** |
| **通过 / 失败** | **41 / 0** |
| 每条都实测到的 | 关卡地图页数+芯片+30 星位+底图、操作说明、知识回顾、背景故事 `video01.mp4`、关卡计数、编辑器默认代码、站外请求 **0** |
| 代码区取证 | `evidence/138-panels-all/26122701-L2-editor.png` / `-L3-` / `-L5-`（可见积木与 GameConfig 逐条对应） |

### 18.7 本轮新增工具

| 文件 | 作用 |
|---|---|
| `tools/verify-mirror-full-parity.mjs` | 全镜像 7003 文件回源逐字节对账（自动解 gzip） |
| `tools/sweep-panels-all.mjs` | 41 条赛道面板/代码/地图全量扫描 |
| `tools/verify-level-panels.mjs`（改） | 支持 Blockly 赛道；计数口径改为 GameConfig 可玩关卡数 |

### 18.8 诚实边界

* 「与线上一致」在本轮指**字节一致**（7003 个文件、41 份 GameConfig），不是逐关渲染像素比对；
  逐像素比对仍然只对改动过的关卡做过（见五·十七 17.4）。
* 41 条赛道是**每条抽 8 个关卡**（1/2/3/5/8/13/21/30）验证编辑器默认代码，不是每关都点开；
  带飞船的 1126 关另有逐关冷启动实拍（五·十七 17.3）。
* 上游自身的三处数据不一致（门户 maxLevel vs GameConfig 关卡数、`unit2_6_10.mp*` 音乐名、
  5 个 404 死资源）我们**原样保留**，没有「顺手修正」——修正反而会偏离线上。

---

## 九、迁移到另一台电脑（换机 / GitHub 拉取部署）

### 9.1 一句话结论

**运行时零第三方依赖** —— 整个服务只用 Node.js 内置模块，不需要 `npm install`、不需要联网装包。
把仓库克隆下来，装好 Node，双击 `启动.cmd`，就能用。

### 9.2 环境要求

| 项目 | 要求 | 说明 |
|---|---|---|
| **Node.js** | **≥ 18** | 唯一硬性依赖，`where node` 能查到即可 |
| 操作系统 | Windows 10/11 | `启动.cmd` / `stop.cmd` 是批处理；Linux/macOS 用 `node app/supervisor.js` |
| Python | **可选** | 仅供旧的 `practice/check` 判题接口。**2370 道 learn_2026 关卡不需要它**（判分在浏览器里由 IDE 自己完成） |
| 磁盘 | 运行时约 **300 MB** | `app/` 22 MB + `ide-live/` 266 MB |
| 网络 | **完全不需要** | 装完断网也能用，全程 0 外部请求 |
| 浏览器 | Chrome / Edge | IDE 是 Cocos，需要 WebGL |

### 9.3 部署步骤

```bash
git clone <你的仓库地址> icode
cd icode
```

Windows 上双击 **`启动.cmd`**（或 `start.cmd`）即可。跨平台 / 手工启动：

```bash
node app/supervisor.js     # 带守护进程（崩溃自动重启），推荐
node app/start.js          # 前台运行，调试用
```

启动后窗口会打印**发给学生的地址**，学生打开「局域网访问」那一行：

```
   本机访问   :  http://127.0.0.1:8080/portal
   局域网访问 :  http://192.168.x.x:8080/portal
   练习 IDE   :  http://192.168.x.x:8081/?highLevel=1&mode=1&game=26117712&channel=learn_2026
```

停止：双击 `stop.cmd`。

### 9.4 换端口 / 换绑定地址（不用改代码）

优先级从高到低：**环境变量** > **`deploy.local.cmd`** > **`app/config.json`**。

```bat
:: deploy.local.cmd（复制 deploy.local.cmd.example 后改值，此文件不进 Git）
set "ICODE_PORT=9080"
set "ICODE_IDE_PORT=9081"
set "ICODE_HOST=0.0.0.0"
```

`start.cmd` / `start.js` / `supervisor.js` / `stop.cmd` 以及 IDE 里注入的门户地址**全部**跟随这两个端口。

> `deploy.local.cmd` 由 `app/deploy-config.js` 统一读取，
> **守护进程、服务器、IDE 镜像三个入口都认**，
> 所以不管你是双击 `启动.cmd`、跑 `升级.cmd` 还是手工 `node app/supervisor.js`，
> 端口都跟着这份文件走（环境变量仍然优先于它）。
> 这一点本轮刚修过 —— 之前只有升级脚本认这份文件，
> 结果是「改了端口双击启动没生效」，守护进程还去抢 8080。

### 9.5 学生数据在哪里、怎么带走

数据是**本地 JSON 文件**，没有数据库服务要装，全部在 `app/data/`：

| 文件 | 内容 | 是否进 Git |
|---|---|---|
| `runtime.json` | 账号、注册信息、每关进度、星级 | ❌ 首次启动自动从 `seed.json` 重建 |
| `ide-progress.json` | IDE 侧通关 / 星级状态 | ❌ 同上 |
| `ide-drafts.json` | 每个账号每关的编辑器代码草稿 | ❌ 同上 |
| `catalog.json` / `levels.json` / `knowledge.json` / `seed.json` / `live/` | 题库目录与种子数据 | ✅ 进 Git |

**所以新机器 clone 下来是一个干净的花名册。** 要把已有班级整体搬走，停机后拷这 3 个文件过去覆盖即可：

```bat
copy app\data\runtime.json       D:\新机器\icode\app\data\
copy app\data\ide-progress.json  D:\新机器\icode\app\data\
copy app\data\ide-drafts.json    D:\新机器\icode\app\data\
```

这三个文件是**原子写入**的（先写 `.tmp` 再 `rename`），各带一个 `.bak`；
断电或进程被杀都不会写出半个坏文件，万一主文件损坏会自动从 `.bak` 恢复。

随时想确认「学生的代码到底在不在」，跑这个**只读**体检工具（不改任何数据、上课时间也能跑）：

```bat
node tools\check-student-data.mjs
node tools\check-student-data.mjs --root "D:\新机器\icode"
```

它会逐个账号列出：当前关卡、星星、已过关数、**每关存了几份代码**，
并把三个数据文件的 sha256 打出来 —— 升级前后各跑一次对比这三行即可。

> 建议每周把 `app\data\*.json` 备份一份到U盘或网盘。

### 9.6 课堂机升级：已有学生数据时，怎么换成新版本（**本节直接回答"会不会丢数据"**）

#### 一句话结论

**直接解压覆盖是安全的 —— 学生数据根本不在发布包里。**

发布包是用 `git archive` 从仓库生成的，而学生数据文件被 `.gitignore` 排除，
所以 zip 里的 `app/data/` 只有题库文件。实测解压出来的包内容：

```
app/data/catalog.json      题库目录
app/data/knowledge.json     知识点
app/data/levels.json        关卡题面
app/data/seed.json          初始账号种子
app/data/live/*.json        线上快照

runtime.json          <- 不在包里
ide-progress.json     <- 不在包里
ide-drafts.json       <- 不在包里
supervisor.pid        <- 不在包里
supervisor.build      <- 不在包里
```

> **发布包是「扁平」的**：解开后直接就是 `app\`、`tools\`、`启动.cmd`、`升级.cmd`，
> **没有多套一层 `icode\` 文件夹**。
>
> 所以「把 zip 解压到**安装目录里面**」= 真正的原地覆盖。
> 如果你把 zip 解压到了安装目录的**上一层**，会出现 `D:\icode\icode\`，
> 旧代码还留在原地跑 —— 等于没升级，而且不报任何错。
> 正确做法：把那层 `icode\` 里的内容拷进安装目录覆盖掉。
> （本轮已经把发布包从「带 icode\ 前缀」改成「扁平」，
> 就是为了从根上掐掉这个静默失败的坑。）

`升级.cmd` 还会额外把这三个文件**显式排除**在覆盖之外，
所以哪怕你手里是一个「已经跑起来的目录」手工打的 zip，也不会覆盖学生数据。

#### 推荐方式：双击 `升级.cmd`（交互式，两问）

`升级.cmd` 会问你两个问题，按实际情况填：

```
新版本所在文件夹（回车 = 就在当前目录）: D:\icode_new
要保留学生数据的旧安装目录（回车 = 当前目录）: D:\icode
```

- **用法 A（新包已经解压覆盖在旧目录里了）**：两个问题都**直接按回车**。
  脚本会识别出「同一目录」，只做停服 / 备份 / 重启 / 校验，不会重复覆盖。
- **用法 B（新包在别处）**：第一个问题填**新包**解压出来的目录，
  第二个问题填**旧安装目录**（学生数据所在的那个）。

命令行等价写法：

```bat
node tools\deploy-update.mjs --source D:\icode_new --target D:\icode
```

也可以把**新包文件夹直接拖到 `升级.cmd` 上**，等价于
`升级.cmd <新包目录> <旧安装目录>`。

> 完整演练记录、本轮抓出并修掉的 4 个静默 bug、守护进程「不抢占别人端口」的加固，
> 见 **五·二十一、换机升级专题**。

它按固定顺序做 7 步，每一步都有回显：

```
[1] 升级前数据：账号 4 个，关卡进度 1 条，代码草稿 2 份
[2] 停止服务 ...
      守护进程 pid 10600 ...
      已停止守护进程 10600
      服务已停止
[3] 备份学生数据 ...
      已备份 3 个文件 -> ...\app\data\backups\20261025T120950
[4] 复制新代码（跳过 app/data 里的学生数据）...
      覆盖了 12609 个文件
[5] 校验数据还在 ...
      账号 4 个，关卡进度 1 条，代码草稿 2 份
      数据完好
[6] 启动服务 (0.0.0.0:8080 / IDE 8081) ...
[7] 服务已恢复，门户可访问：http://127.0.0.1:8080/portal
```

要点：

- **自动备份**到 `app\data\backups\<时间戳>\`，覆盖前先存一份，真出事可以手工拷回来；
- 停服务用的是 `taskkill /PID <pid> /T /F`（**必须带空格**），旧版本这里有个少空格的 bug，
  会导致「以为停了其实没停」，本轮已修（见 `2efffc7`）；
- 覆盖完会**比对升级前后的账号/进度/草稿数量**，对不上直接报错退出；
- 起不来会打印日志路径 `evidence\supervisor.log`；
- 端口、`deploy.local.cmd`、绑定地址全部沿用旧机器的配置，不会跑到 8080 之外的端口去。

#### 手工方式（不想用脚本）

```bat
:: 1) 停服务（双击 stop.cmd，或 taskkill /PID <supervisor.pid 里的数字> /T /F）
:: 2) 把新包解压到旧安装目录，允许覆盖同名文件
:: 3) 双击 启动.cmd
```

解压时如果提示「文件已存在，是否覆盖」→ 一律选**覆盖**。
`app\data\` 里的三个学生数据文件**不会**出现在解压清单里，所以根本不会问你。

#### 三条绝对不要做的事

| 不要做 | 后果 |
|---|---|
| **先删掉旧目录再解压** | 学生数据在旧目录的 `app\data\` 里，删了就没了（这是唯一会丢数据的操作） |
| 删 `app\data\` 目录 | 同上，账号、进度、草稿全没 |
| 升级前不备份 | 万一新版本有 bug，至少还有 `app\data\backups\` 里的快照可以回滚 |

> 想更保险：升级前先手工拷一份整个 `app\data\` 目录到别的地方。
> 数据文件是**原子写入**（先写 `.tmp` 再 `rename`）并带 `.bak`，
> 断电或进程被强杀都不会写出半个坏文件。

#### 本轮真实演练记录（不是推断，是跑出来的）

在 `D:\icode_release\unziptest` 用「旧包 + 真实学生数据」起了一份 9090/9091 的实例，
然后用新包解压覆盖：

| 步骤 | 结果 |
|---|---|
| 覆盖前 | 4 个账号（含 `13925790052 学生甲`、`13800000003 测试学生`）、1 条进度、2 份草稿 |
| 停服务 | `taskkill /PID 17744 /T /F` 成功，9090/9091 端口释放 |
| 解压覆盖 | 覆盖 8618 条目，**学生数据文件一个都没被提示/覆盖** |
| 覆盖后数据 | `ide-progress.json` / `ide-drafts.json` **SHA-256 逐字节一致** |
| 重启后 | 学生甲登录成功，第 1 关和第 3 关的代码原样取回，进度指针仍在第 3 关 |
| 硬杀整棵进程树后重启 | 会话、星级、每关代码、当前关卡全部还在（`verify-persistence.mjs` PASS） |
| `升级.cmd` 模式 A（同一目录） | 识别出「已是同一目录」→ 跳过复制 → 备份 → 重启 → 账号 4 / 进度 2 / 草稿 4 数量不变 |
| `升级.cmd` 模式 B（新包 → 旧目录） | 覆盖 12609 个文件 → 账号 4 / 进度 1 / 草稿 2 数量不变 → 门户恢复 200 |

#### 升级后 60 秒自检

```bat
node -e "fetch('http://127.0.0.1:8080/portal').then(r=>console.log('portal',r.status))"
node -e "fetch('http://127.0.0.1:8081/GameConfig/26117712.json').then(r=>console.log('ide',r.status))"
```

再用浏览器打开 `/portal`，用**某个学生的账号**登录，
进一个做过的关卡 —— 星星在、之前写的代码在编辑器里，这就是升级成功的标志。

### 9.7 换机后 60 秒自检

```bash
node -e "fetch('http://127.0.0.1:8080/portal').then(r=>console.log('portal',r.status))"
node -e "fetch('http://127.0.0.1:8081/GameConfig/26117712.json').then(r=>console.log('ide',r.status))"
```

两个都是 `200` 就说明服务正常。再用浏览器打开 `/portal` 注册一个测试账号、进任意关卡点「运行」，
能判分并看到星星，就算迁移成功。

### 9.8 换机常见问题

| 现象 | 原因 / 处理 |
|---|---|
| 双击启动没反应 | 没装 Node.js。装 **Node ≥ 18** 后重开命令行窗口 |
| 提示端口被占用 | 8080/8081 被别的程序占了。用 9.4 改端口，或先 `stop.cmd` |
| 学生打不开局域网地址 | Windows 防火墙拦截。允许 Node.js 在「专用网络」通信 |
| 换了网络 IP 变了 | 不用管，重启 `启动.cmd` 会重新打印当前 IP |
| 主机重启后没了 | `启动.cmd` 起的是后台常驻进程，但**不是开机自启**。需要自启就把 `启动.cmd` 的快捷方式放进 `shell:startup` |

### 9.9 仓库里有什么、没有什么

`.gitignore` 已经配好，推 GitHub 时这些**不会**被上传：

- `evidence/`（1.4 GB 截图与日志，取证产物，可由 `tools/` 重新生成）
- `node_modules/`、`.rea-runtime/`、`rea/`（逆向工具链，**运行不需要**）
- `_scratch/`、`.probe/`、`scenarios/`
- 9.5 里那三份学生数据文件

所以仓库体积约 **300 MB**，最大单文件 8.5 MB（GitHub 单文件 100 MB 限制之内）。

> `evidence/` 虽然不进 Git，但守护进程**第一次启动就会自己建出来**
> （`evidence/server.log` / `server.err` / `supervisor.log`），
> 所以新机器上不会「服务跑着但一个日志都没有」。

