# tools/scratch — 一次性排查脚本（不是工程的一部分

这些是定位「飞船看不见 / Dev 悬空」问题时临时写的一次性探针：
每个文件只回答一个具体问题（某个 uuid 指向哪个图集、某张 TMX 的图层长什么样、
两份截图差多少像素……），彼此不共享状态，也没有回归价值。

排查结论已经沉淀成正式工具，本目录仅作留档：

| 正式工具 | 取代了这里的 |
|---|---|
| `tools/dump-tmx.mjs` | `tmp-dumpstage.mjs`、`tmp-dumptmx.mjs`、`tmp-tmx*.mjs`、`tmp-grid.mjs` |
| `tools/probe-ship-deep.mjs` | `tmp-spinedata.mjs`、`tmp-spineassets.mjs`、`tmp-spineinfo.mjs`、`tmp-anim.mjs` |
| `tools/probe-ship-ab.mjs` | `tmp-abdiff.mjs`、`tmp-imgdiff.mjs`、`tmp-png-pixdiff.mjs` |
| `tools/audit-level-standing.mjs` | `tmp-idx.mjs`、`tmp-float.mjs`、`tmp-objgrp.mjs` |
| `tools/repair-floating-levels.mjs` | `tmp-stage2.mjs`、`tmp-tileset.mjs` |
| `tools/sweep-level-render.mjs` | `tmp-sweepres.mjs`、`tmp-l36.mjs` |
| `tools/verify-mirror-parity.mjs` | `tmp-parity.mjs`、`tmp-instlog.mjs` |

不需要的东西可以直接删掉整个目录，不影响运行、验证或文档。
