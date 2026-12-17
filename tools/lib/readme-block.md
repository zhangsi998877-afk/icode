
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
必须重写。进一步审计发现两个叠加缺陷：

- 根因一：线上原版只把代码存在**一个** `localStorage["userAutoSaveCode"]` 槽位里
  （`autoSaveCode()` 在 RUN 时写、`toFront_importCode` 进关时读）。
  **同一浏览器上所有账号共用这一个槽**，最后一次跑哪关就覆盖哪关，
  且清浏览器缓存 / 换电脑全部丢失。
- 根因二：本地 IDE 后端**根本没有代码持久化路由**，只同步了关卡进度。

- 修法（服务端为准，保留 bundle 自身 autosave 行为不变）：
  - `app/ide.js`：新增草稿库 `app/data/ide-drafts.json`，
    主键 `gameId::mode::levelId::userId`；新增 3 个**仅本地**（`/_local/`）动作
    `codeDraft`（读，取指定关卡或该账号当前关卡）、
    `codeDraftSave`（写）、`codeDraftClear`（清，即编辑器「重置代码」）。
  - `app/ide.js` 的 `IDE_SHELL_HEAD` 注入 draft-sync 脚本（**在 bundle 之前**跑）：
    进站时用同步 XHR 拉取草稿并预置 `localStorage.userAutoSaveCode`，
    让 bundle 自己的恢复逻辑原样生效；再包装
    `Storage.prototype.setItem` / `removeItem`，
    把每一次 RUN 自动保存 / 重置代码镜像回服务端。
  - `app/start.js`：两处 `/_local/` 处理（8080 / 8081）补上
    `readBody` + `parseBody` 并并入 `params`（此前请求体被忽略）。
  - `tools/reset-runtime.mjs`：运行时重置时一并清空 `ide-drafts.json`。
- 端到端实测（`tools/verify-drafts.mjs`，全通过）：
  写码 → RUN → 刷新页面 → 代码恢复；**换账号**同关卡**看不到**别人的代码；
  **全新浏览器进程**（localStorage 为空）→ 仍能从服务端恢复；
  点「重置代码」→ 服务端草稿同步清除 → 再进入回到默认代码。
  落盘主键实测形如 `26117711::1::1::6223708`（A）、`…::6223709`（B）。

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
