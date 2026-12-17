/**
 * build-levels.mjs — generate the local 120-level practice bank.
 *
 * Authenticity anchors:
 *  - maxLevel = 120 comes from the real captured gameInfo payload (all 6 tracks).
 *  - 图形化 / Python tracks are organised strictly by the recovered bundle's
 *    knowledge.json taxonomy (categories x level_1..level_5, aliasMap -> table).
 *  - C++ has no taxonomy in the bundle, so it gets its own concept progression.
 *  - Exercise *bodies* are authored locally: the real 120 level bodies are AES
 *    encrypted server-side data (game/queryGameAesKey + decryptWithKey) and are
 *    not present in any shipped bundle.
 */
import { readFileSync, writeFileSync } from "node:fs";

const know = JSON.parse(readFileSync("app/data/knowledge.json", "utf8"));
const TIERS = ["level_1", "level_2", "level_3", "level_4", "level_5"];
const pointsOf = (row, tier) => String(row[tier] || "").split("\n").map((s) => s.trim()).filter(Boolean);

let seed = 20261018;
const rnd = () => ((seed = (seed * 1103515245 + 12345) & 0x7fffffff) / 0x7fffffff);
const int = (a, b) => a + Math.floor(rnd() * (b - a + 1));
const pick = (a) => a[Math.floor(rnd() * a.length)];
const uniqChoices = (correct, rndVals) => {
  const key = String(correct);
  const set = [key];
  const add = (v) => {
    const t = String(v);
    if (t === "" || set.includes(t)) return false;
    set.push(t);
    return true;
  };
  for (const v of rndVals) { if (set.length >= 4) break; add(v); }
  // Top up with deterministic near-misses so the four options stay distinct.
  const num = Number(correct);
  if (Number.isFinite(num)) {
    for (const d of [1, -1, 2, -2, 10, -10, 3]) {
      if (set.length >= 4) break;
      add(num + d);
    }
  } else {
    for (const suffix of ["1", "2", "3", "4"]) {
      if (set.length >= 4) break;
      add(key + suffix);
    }
  }
  let n = 0;
  while (set.length < 4) { if (!add(String(n++))) n++; }
  for (let i = set.length - 1; i > 0; i--) { const j = Math.floor(rnd() * (i + 1)); [set[i], set[j]] = [set[j], set[i]]; }
  return { choices: set, answer: set.indexOf(key) };
};

/* ============================ PYTHON bank ============================ */
const PY = {
  "基本运动指令": () => {
    const d = int(3, 12), t = int(2, 6);
    return { task: `机器人从 0 出发向前走 ${d} 步，再后退 ${t} 步，输出最终位置。`,
      starter: `# 读入步数并计算最终位置\n`, tests: [[`${d} ${t}`, `${d - t}`]], hint: "最终位置 = 前进 - 后退。" };
  },
  "变量基础": () => {
    const a = int(2, 9), b = int(2, 9);
    return { task: `读入两个整数 a 和 b，输出它们的和。`, starter: `a = int(input())\nb = int(input())\n`,
      tests: [[`${a} ${b}`, `${a + b}`]], hint: "把两个输入相加后 print。" };
  },
  "多变量的应用": () => {
    const a = int(3, 9), b = int(3, 9), c = int(3, 9);
    return { task: `读入三个整数 a、b、c，交换 a 和 b 后输出 a b c（空格分隔）。`, starter: `a, b, c = map(int, input().split())\n`,
      tests: [[`${a} ${b} ${c}`, `${b} ${a} ${c}`]], hint: "用临时变量 t 保存 a。" };
  },
  "变量的计算": () => {
    const a = int(4, 19);
    return { task: `读入整数 n，输出 n 的平方与立方之和。`, starter: `n = int(input())\n`,
      tests: [[`${a}`, `${a * a + a ** 3}`]], hint: "n*n + n*n*n。" };
  },
  "循环与变量": () => {
    const n = int(4, 8);
    let s = 0; for (let i = 1; i <= n; i++) s += i;
    return { task: `读入 n，用循环累加输出 1+2+...+n。`, starter: `n = int(input())\ns = 0\nfor i in range(1, n + 1):\n    s += i\nprint(s)\n`,
      tests: [[`${n}`, `${s}`]], hint: "循环里 s += i。" };
  },
  "for循环基础": () => {
    const n = int(3, 6);
    const rows = []; for (let i = 1; i <= n; i++) rows.push("*".repeat(i));
    return { task: `读入 n，输出 n 行，第 i 行 i 个星号。`, starter: `n = int(input())\nfor i in range(1, n + 1):\n    pass\n`,
      tests: [[`${n}`, rows.join("\n")]], hint: "print('*' * i)。" };
  },
  "简单循环规划": () => {
    const n = int(3, 6), step = int(2, 5);
    const out = []; for (let i = 0; i < n; i++) out.push(i * step);
    return { task: `读入 n 和 step，输出 n 个数 0,step,2*step,...。`, starter: `n, step = map(int, input().split())\n`,
      tests: [[`${n} ${step}`, out.join("\n")]], hint: "循环变量从 0 到 n-1。" };
  },
  "复杂循环规划": () => {
    const n = int(3, 5), k = int(2, 4);
    const out = []; for (let i = 1; i <= n; i++) out.push(i * k);
    return { task: `读入 n 和 k，输出 n 行：第 i 行输出 i*k。`, starter: `n, k = map(int, input().split())\n`,
      tests: [[`${n} ${k}`, out.join("\n")]], hint: "第 i 行输出 i*k。" };
  },
  "循环中的变量": () => {
    const n = int(3, 6);
    let s = 0; for (let i = 1; i <= n; i++) s += i * i;
    return { task: `读入 n，输出 1²+2²+...+n²。`, starter: `n = int(input())\ns = 0\nfor i in range(1, n + 1):\n    s += i * i\nprint(s)\n`,
      tests: [[`${n}`, `${s}`]], hint: "s += i*i。" };
  },
  "range函数": () => {
    const a = int(1, 5), b = int(6, 20);
    let s = 0; for (let i = a; i <= b; i++) s += i;
    return { task: `读入 a b（a<=b），输出 a 到 b 的和。`, starter: `a, b = map(int, input().split())\n`,
      tests: [[`${a} ${b}`, `${s}`]], hint: "range(a, b+1)。" };
  },
  "简单嵌套循环": () => {
    const n = int(2, 4);
    const rows = []; for (let i = 0; i < n; i++) { let r = ""; for (let j = 0; j < n; j++) r += (i + j) % 10; rows.push(r); }
    return { task: `读入 n，输出 n×n 方阵，第 i 行第 j 列为 (i+j)%10。`, starter: `n = int(input())\nfor i in range(n):\n    row = ''\n    for j in range(n):\n        row += str((i + j) % 10)\n    print(row)\n`,
      tests: [[`${n}`, rows.join("\n")]], hint: "内层拼字符串。" };
  },
  "复杂嵌套循环": () => {
    const n = int(2, 4);
    let c = 0; for (let i = 1; i <= n; i++) for (let j = 1; j <= n; j++) if ((i * j) % 2 === 0) c++;
    return { task: `读入 n，输出 i、j 都在 1..n 且 i*j 为偶数的数对个数。`, starter: `n = int(input())\ncnt = 0\nfor i in range(1, n + 1):\n    for j in range(1, n + 1):\n        pass\nprint(cnt)\n`,
      tests: [[`${n}`, `${c}`]], hint: "i*j 偶数 <=> i 或 j 偶。" };
  },
  "坐标的计算": () => {
    const x = int(0, 9), y = int(0, 9), dx = int(-5, 9), dy = int(-5, 9);
    return { task: `机器人初始 (x, y)，沿 x 移 dx、沿 y 移 dy，输出新坐标。`, starter: `x, y, dx, dy = map(int, input().split())\n`,
      tests: [[`${x} ${y} ${dx} ${dy}`, `${x + dx} ${y + dy}`]], hint: "(x+dx, y+dy)。" };
  },
  "坐标的应用": () => {
    const x = int(0, 9), y = int(0, 9), nx = int(-9, 9), ny = int(-9, 9);
    return { task: `从 (x,y) 到 (nx,ny)，输出曼哈顿距离 |x-nx|+|y-ny|。`, starter: `x, y, nx, ny = map(int, input().split())\n`,
      tests: [[`${x} ${y} ${nx} ${ny}`, `${Math.abs(x - nx) + Math.abs(y - ny)}`]], hint: "差的绝对值相加。" };
  },
  "飞板的应用": () => {
    const arr = Array.from({ length: int(4, 6) }, () => int(1, 15));
    const s = arr.reduce((a, b) => a + b, 0);
    return { task: `读入 n 和 n 个整数（每经过一块飞板收集一个数字），输出收集到的总和。`, starter: `data = list(map(int, input().split()))\nnums = data[1:1 + data[0]]\n`,
      tests: [[`${arr.length} ${arr.join(" ")}`, `${s}`]], hint: "遍历 nums 累加。" };
  },
  "列表的遍历": () => {
    const arr = Array.from({ length: int(4, 6) }, () => int(1, 20));
    const s = arr.reduce((a, b) => a + b, 0);
    return { task: `读入 n 和 n 个整数，输出它们的总和。`, starter: `data = list(map(int, input().split()))\n`,
      tests: [[`${arr.length} ${arr.join(" ")}`, `${s}`]], hint: "for x in nums: s += x" };
  },
  "列表综合应用": () => {
    const arr = Array.from({ length: int(4, 6) }, () => int(1, 20));
    const m = Math.max(...arr);
    return { task: `读入 n 和 n 个整数，输出最大值。`, starter: `data = list(map(int, input().split()))\n`,
      tests: [[`${arr.length} ${arr.join(" ")}`, `${m}`]], hint: "维护当前最大值。" };
  },
  "坐标与列表遍历的综合应用": () => {
    const pts = Array.from({ length: int(3, 5) }, () => [int(-9, 9), int(-9, 9)]);
    const total = pts.reduce((a, [x, y]) => a + Math.abs(x) + Math.abs(y), 0);
    return { task: `读入 n，然后 n 组坐标 (x y)，输出所有坐标到原点的曼哈顿距离之和。`, starter: `data = list(map(int, input().split()))\nn = data[0]\n`,
      tests: [[`${pts.length} ` + pts.map((p) => p.join(" ")).join(" "), `${total}`]], hint: "遍历坐标累加 |x|+|y|。" };
  },
  "if语句入门": () => {
    const n = int(0, 20);
    return { task: `读入 n，偶数输出 even，否则 odd。`, starter: `n = int(input())\n`,
      tests: [[`${n}`, n % 2 === 0 ? "even" : "odd"]], hint: "n % 2。" };
  },
  "双分支条件": () => {
    const n = int(0, 100);
    return { task: `读入成绩 n，>=60 输出 pass，否则 fail。`, starter: `n = int(input())\n`,
      tests: [[`${n}`, n >= 60 ? "pass" : "fail"]], hint: "if/else。" };
  },
  "逻辑运算符": () => {
    const a = int(-5, 9), b = int(-5, 9);
    const res = a > 0 && b > 0 ? "both" : a > 0 || b > 0 ? "one" : "none";
    return { task: `读入 a b：都正输出 both；一个正输出 one；都不正输出 none。`, starter: `a, b = map(int, input().split())\n`,
      tests: [[`${a} ${b}`, res]], hint: "先 && 再 ||。" };
  },
  "if语句综合应用": () => {
    const n = int(1, 100);
    const g = n >= 90 ? "A" : n >= 80 ? "B" : n >= 60 ? "C" : "D";
    return { task: `读入分数 n，按 90/80/60 输出 A/B/C/D。`, starter: `n = int(input())\n`,
      tests: [[`${n}`, g]], hint: "从高到低判断。" };
  },
  "while入门": () => {
    const n = int(3, 6);
    return { task: `读入 n，用 while 从 n 倒数输出到 1。`, starter: `n = int(input())\nwhile n > 0:\n    print(n)\n    n -= 1\n`,
      tests: [[`${n}`, Array.from({ length: n }, (_, i) => n - i).join("\n")]], hint: "n>0 时输出并 n-=1。" };
  },
  "太阳能板/绿色飞板/绿色能量": () => {
    const n = int(6, 15);
    let s = 0, i = 1; while (i <= n) { if (i % 3 === 0) s += i; i++; } // collect every 3rd
    return { task: `读入 n，用 while 循环输出 1..n 中 3 的倍数之和。`, starter: `n = int(input())\ns = 0; i = 1\nwhile i <= n:\n    i += 1\nprint(s)\n`,
      tests: [[`${n}`, `${s}`]], hint: "i%3==0 时累加。" };
  },
  "while应用": () => {
    const n = int(3, 6); let s = 0, i = 1; while (i <= n) { s += i; i++; }
    return { task: `读入 n，用 while 计算并输出 1+2+...+n。`, starter: `n = int(input())\ns = 0; i = 1\n`,
      tests: [[`${n}`, `${s}`]], hint: "i 从 1 每次 +1。" };
  },
  "while语句综合应用": () => {
    const n = int(10, 20); let s = 0, i = 1; while (i <= n) { if (i % 2 == 0) s += i; i++; }
    return { task: `读入 n，用 while 输出 1..n 所有偶数之和。`, starter: `n = int(input())\ns = 0; i = 1\nwhile i <= n:\n    i += 1\nprint(s)\n`,
      tests: [[`${n}`, `${s}`]], hint: "偶数才累加。" };
  },
  "简单函数": () => {
    const a = int(2, 9);
    return { task: `定义函数 double(x) 返回 2 倍，读入整数输出结果。`, starter: `def double(x):\n    return x * 2\n\nprint(double(int(input())))\n`,
      tests: [[`${a}`, `${a * 2}`]], hint: "return x*2。" };
  },
  "带参数的函数": () => {
    const a = int(2, 9), b = int(2, 9);
    return { task: `定义函数 add(a,b) 返回两数之和，读入两个整数输出结果。`, starter: `def add(a, b):\n    return a + b\n\na, b = map(int, input().split())\nprint(add(a, b))\n`,
      tests: [[`${a} ${b}`, `${a + b}`]], hint: "return a+b。" };
  },
  "递归函数": () => {
    const n = int(3, 6);
    const fact = (x) => (x <= 1 ? 1 : x * fact(x - 1));
    return { task: `定义递归函数 fact(n) 返回阶乘（fact(1)=1），读入 n 输出结果。`, starter: `def fact(n):\n    if n <= 1:\n        return 1\n    return n * fact(n - 1)\n\nprint(fact(int(input())))\n`,
      tests: [[`${n}`, `${fact(n)}`]], hint: "return n*fact(n-1)。" };
  },
};

/* ======================= 图形化 (blockly) bank ======================= */
const BLK = {
  "基本运动指令": () => ({ task: "排列积木让小车走出正方形路径（前进→右转→前进→左转）。",
    blocks: ["前进 10", "右转 90", "前进 10", "左转 90"].map((l, i) => ({ id: "b" + i, label: l })), answer: ["b0", "b1", "b2", "b3"], hint: "前进、右转、前进、左转。" }),
  "简单重复执行": () => ({ task: "把“前进 5”放进“重复执行 4 次”里，走一条直线。",
    blocks: [{ id: "r", label: "重复执行 4 次 { }" }, { id: "i", label: "前进 5" }], answer: ["r"], hint: "重复积木套住前进。" }),
  "简单路线规划": () => ({ task: "规划一条 L 形路线：先前进再右转，最后前进。",
    blocks: [{ id: "f", label: "前进 10" }, { id: "t", label: "右转 90" }, { id: "f2", label: "前进 10" }], answer: ["f", "t", "f2"], hint: "前进、右转、再前进。" }),
  "复杂重复规划": () => ({ task: "两层嵌套重复走出 3×3 方格路线。",
    blocks: [{ id: "o", label: "重复执行 3 次 { }" }, { id: "i", label: "重复执行 3 次 { }" }, { id: "f", label: "前进 10" }], answer: ["o", "i", "f"], hint: "外内各套重复，前进放最内。" }),
  "重复执行应用": () => ({ task: "重复“前进+右转”走出回字路线。",
    blocks: [{ id: "r", label: "重复执行 4 次 { }" }, { id: "f", label: "前进 10" }, { id: "t", label: "右转 90" }], answer: ["r", "f", "t"], hint: "重复里先前进再右转。" }),
  "简单嵌套重复": () => ({ task: "嵌套重复打印 3 行“#”三角形。",
    blocks: [{ id: "o", label: "重复执行 3 次 { }" }, { id: "p", label: "打印 #" }], answer: ["o", "p"], hint: "外层次数，内层打印。" }),
  "复杂嵌套重复": () => ({ task: "外 4 次内 2 次，输出 4 行“##”。",
    blocks: [{ id: "o", label: "重复执行 4 次 { }" }, { id: "i", label: "重复执行 2 次 { }" }, { id: "p", label: "打印 #" }], answer: ["o", "i", "p"], hint: "外 4 行每行 2 个 #。" }),
  "嵌套重复": () => ({ task: "用重复嵌套走出棋盘格 2×2 的路线。",
    blocks: [{ id: "o", label: "重复执行 2 次 { }" }, { id: "i", label: "重复执行 2 次 { }" }, { id: "f", label: "前进 10" }, { id: "t", label: "右转 90" }], answer: ["o", "i", "f", "t"], hint: "两层重复内含前进右转。" }),
  "嵌套综合应用": () => ({ task: "先重复 2 次画正方形，再重复 3 次前进。",
    blocks: [{ id: "r2", label: "重复执行 2 次 { }" }, { id: "f", label: "前进 10" }, { id: "t", label: "右转 90" }, { id: "r3", label: "重复执行 3 次 { }" }], answer: ["r2", "f", "t", "r3"], hint: "先正方形再前进。" }),
  "变量基础": () => ({ task: "新建变量 s 设为 10 并输出。",
    blocks: [{ id: "s", label: "将 s 设为 10" }, { id: "p", label: "输出 s" }], answer: ["s", "p"], hint: "先赋值后输出。" }),
  "重复与变量": () => ({ task: "用变量 i 记录次数，每次前进后 i 加 1。",
    blocks: [{ id: "i0", label: "将 i 设为 0" }, { id: "r", label: "重复 i 次 { }" }, { id: "f", label: "前进 10" }, { id: "i1", label: "将 i 增加 1" }], answer: ["i0", "r", "f", "i1"], hint: "i 从 0 每次 +1。" }),
  "多变量的应用": () => ({ task: "定义 x=3、y=5，输出它们的和。",
    blocks: [{ id: "x", label: "将 x 设为 3" }, { id: "y", label: "将 y 设为 5" }, { id: "s", label: "将 s 设为 x+y" }, { id: "p", label: "输出 s" }], answer: ["x", "y", "s", "p"], hint: "赋值后算和。" }),
  "变量的计算": () => ({ task: "分两步：s=a+b，再 s=s*2，输出 s。",
    blocks: [{ id: "a", label: "将 a 设为 4" }, { id: "b", label: "将 b 设为 6" }, { id: "s", label: "将 s 设为 a+b" }, { id: "d", label: "将 s 设为 s*2" }, { id: "p", label: "输出 s" }], answer: ["a", "b", "s", "d", "p"], hint: "注意分两步。" }),
  "如果积木入门": () => ({ task: "如果 c=1 输出“红色”。",
    blocks: [{ id: "c", label: "将 c 设为 1" }, { id: "if", label: "如果 c=1 那么 { 输出 红色 }" }], answer: ["c", "if"], hint: "先设 c 再判断。" }),
  "双分支条件入门": () => ({ task: "如果 n>0 输出“正”否则“非正”。",
    blocks: [{ id: "if", label: "如果 n>0 那么 { 输出 正 } 否则 { 输出 非正 }" }], answer: ["if"], hint: "双分支如果。" }),
  "逻辑运算积木": () => ({ task: "如果 a>0 并且 b>0 输出“都为正”。",
    blocks: [{ id: "if", label: "如果 (a>0 并且 b>0) 那么 { 输出 都为正 }" }], answer: ["if"], hint: "用“并且”。" }),
  "复杂条件应用": () => ({ task: "如果 n 是 3 的倍数输出“整除”否则“不整除”。",
    blocks: [{ id: "if", label: "如果 (n 除以 3 的余数=0) 那么 { 输出 整除 } 否则 { 输出 不整除 }" }], answer: ["if"], hint: "取余判倍数。" }),
  "条件语句综合应用": () => ({ task: "如果 n>0 且为偶数输出“A”否则“B”。",
    blocks: [{ id: "if", label: "如果 (n>0 并且 n 除以2的余数=0) 那么 { 输出 A } 否则 { 输出 B }" }], answer: ["if"], hint: "两个条件“并且”。" }),
  "简单函数": () => ({ task: "定义“前进一步”，调用两次。",
    blocks: [{ id: "fn", label: "定义 函数 前进一步 { 前进 10 }" }, { id: "c", label: "调用 前进一步" }, { id: "c2", label: "调用 前进一步" }], answer: ["fn", "c", "c2"], hint: "先定义再调用。" }),
  "带参数的函数": () => ({ task: "定义“前进 n 步(n)”，调用前进 5 步。",
    blocks: [{ id: "fn", label: "定义 函数 前进n步(参数 n) { 前进 n }" }, { id: "c", label: "调用 前进n步(5)" }], answer: ["fn", "c"], hint: "函数带参数。" }),
};

/* ============================ C++ bank ============================== */
/* C++ has no taxonomy in the bundle -> dedicated concept progression. */
const CPP_TOPICS = {
  1: ["变量与类型", "输入输出", "运算符", "if分支", "for循环", "while循环", "一维数组"],
  2: ["嵌套循环", "循环与变量", "数组遍历", "字符串", "函数", "函数与参数", "结构体"],
  3: ["二维数组", "指针基础", "指针与数组", "引用", "递归函数", "排序查找", "字符串处理"],
  4: ["结构体与指针", "动态数组vector", "STL算法", "二分查找", "冒泡排序", "选择排序", "计数与标记"],
  5: ["快速排序思想", "图的表示", "广度优先", "深度优先", "动态规划一维", "动态规划二维", "贪心与背包"],
};
const CPP = {
  "变量与类型": () => { const a = int(1, 9), b = int(1, 9); const c = uniqChoices(a + b, [a + b + 1, a * b, Math.abs(a - b)]); return { task: "下面 C++ 代码输出什么？", code: `#include <iostream>\nusing namespace std;\nint main(){ int a=${a}, b=${b}; cout << a+b << endl; return 0; }`, ...c, hint: "输出 a+b。" }; },
  "输入输出": () => { const v = int(10, 99); const c = uniqChoices(v, [v + 1, v - 1, v * 2]); return { task: "下面 C++ 代码输出什么？", code: `#include <iostream>\nusing namespace std;\nint main(){ int n=${v}; cout << n << endl; return 0; }`, ...c, hint: "直接输出 n。" }; },
  "运算符": () => { const a = int(3, 9), b = int(2, 5); const c = uniqChoices(Math.floor(a / b), [a % b, a * b, a - b]); return { task: "下面 C++ 代码输出什么？", code: `#include <iostream>\nusing namespace std;\nint main(){ int a=${a}, b=${b}; cout << a/b << endl; return 0; }`, ...c, hint: "整数除法。" }; },
  "if分支": () => { const n = int(1, 20); const out = n % 2 === 0 ? "even" : "odd"; const c = uniqChoices(out, [out === "even" ? "odd" : "even", "even", "odd"]); return { task: "下面 C++ 代码输出什么？", code: `#include <iostream>\nusing namespace std;\nint main(){ int n=${n}; if(n%2==0) cout<<"even"; else cout<<"odd"; return 0; }`, ...c, hint: "判断奇偶。" }; },
  "for循环": () => { const n = int(3, 6); let s = 0; for (let i = 1; i <= n; i++) s += i; const c = uniqChoices(s, [s + n, n, n * (n - 1) / 2]); return { task: "下面 C++ 代码输出什么？", code: `#include <iostream>\nusing namespace std;\nint main(){ int s=0; for(int i=1;i<=${n};i++) s+=i; cout<<s<<endl; return 0; }`, ...c, hint: "累加 1..n。" }; },
  "while循环": () => { const n = int(3, 6); let i = n, cnt = 0; while (i > 0) { cnt++; i--; } const c = uniqChoices(cnt, [n + 1, n - 1, 0]); return { task: "下面 C++ 代码输出什么？", code: `#include <iostream>\nusing namespace std;\nint main(){ int i=${n},c=0; while(i>0){c++;i--;} cout<<c<<endl; return 0; }`, ...c, hint: "循环 n 次。" }; },
  "一维数组": () => { const arr = [3, 1, 4, 1, 5]; const idx = int(0, 4); const c = uniqChoices(arr[idx], [arr[(idx + 1) % 5], arr[0], arr[4]]); return { task: "下面 C++ 代码输出什么？", code: `#include <iostream>\nusing namespace std;\nint main(){ int a[5]={${arr.join(",")}}; cout<<a[${idx}]<<endl; return 0; }`, ...c, hint: "下标从 0 开始。" }; },
  "嵌套循环": () => { const n = int(2, 4); let s = 0; for (let i = 1; i <= n; i++) for (let j = 1; j <= n; j++) s += i * j; const c = uniqChoices(s, [s + 1, n, n * n]); return { task: "下面 C++ 代码输出什么？", code: `#include <iostream>\nusing namespace std;\nint main(){ int s=0; for(int i=1;i<=${n};i++) for(int j=1;j<=${n};j++) s+=i*j; cout<<s<<endl; return 0; }`, ...c, hint: "累加所有 i*j。" }; },
  "循环与变量": () => { const n = int(3, 5); let s = 0; for (let i = 0; i < n; i++) s += (i + 1) * (i + 1); const c = uniqChoices(s, [s + 1, n, n * n]); return { task: "下面 C++ 代码输出什么？", code: `#include <iostream>\nusing namespace std;\nint main(){ int s=0; for(int i=0;i<${n};i++) s+=(i+1)*(i+1); cout<<s<<endl; return 0; }`, ...c, hint: "累加 1²..n²。" }; },
  "数组遍历": () => { const arr = [2, 4, 6, 8]; const s = arr.reduce((a, b) => a + b, 0); const c = uniqChoices(s, [s / 2, arr[0], arr[arr.length - 1]]); return { task: "下面 C++ 代码输出什么？", code: `#include <iostream>\nusing namespace std;\nint main(){ int a[4]={${arr.join(",")}}; int s=0; for(int i=0;i<4;i++) s+=a[i]; cout<<s<<endl; return 0; }`, ...c, hint: "遍历求和。" }; },
  "字符串": () => { const s = pick(["icode", "hello", "python", "blockly"]); const c = uniqChoices(s.length, [s.length + 1, s.length - 1, 0]); return { task: "下面 C++ 代码输出什么？", code: `#include <iostream>\n#include <string>\nusing namespace std;\nint main(){ string s="${s}"; cout<<s.size()<<endl; return 0; }`, ...c, hint: "size() 是长度。" }; },
  "函数": () => { const a = int(2, 9); const c = uniqChoices(a * a, [a * 2, a + a, a]); return { task: "下面 C++ 代码输出什么？", code: `#include <iostream>\nusing namespace std;\nint f(int x){ return x*x; }\nint main(){ cout<<f(${a})<<endl; return 0; }`, ...c, hint: "返回 x*x。" }; },
  "函数与参数": () => { const a = int(2, 9), b = int(2, 9); const c = uniqChoices(a + b, [a * b, a - b, Math.abs(a - b)]); return { task: "下面 C++ 代码输出什么？", code: `#include <iostream>\nusing namespace std;\nint add(int a,int b){ return a+b; }\nint main(){ cout<<add(${a},${b})<<endl; return 0; }`, ...c, hint: "调用 add。" }; },
  "结构体": () => { const v = int(10, 99); const c = uniqChoices(v + 1, [v, v + 2, 0]); return { task: "下面 C++ 代码输出什么？", code: `#include <iostream>\nusing namespace std;\nstruct P{ int x; };\nint main(){ P p; p.x=${v}; cout<<p.x+1<<endl; return 0; }`, ...c, hint: "p.x 加 1。" }; },
  "二维数组": () => { const a = int(2, 4); const b = int(2, 4); const c = uniqChoices(a * b, [a + b, a - b, a]); return { task: "下面 C++ 代码输出什么？", code: `#include <iostream>\nusing namespace std;\nint main(){ int a[${a}][${b}]; cout<<${a}*${b}<<endl; return 0; }`, ...c, hint: "总元素个数。" }; },
  "指针基础": () => { const v = int(10, 99); const c = uniqChoices(v, [v + 1, 0, v * 2]); return { task: "下面 C++ 代码输出什么？", code: `#include <iostream>\nusing namespace std;\nint main(){ int x=${v}; int *p=&x; cout<<*p<<endl; return 0; }`, ...c, hint: "*p 是 x 的值。" }; },
  "指针与数组": () => { const arr = [4, 7, 2]; const c = uniqChoices(arr[1], [arr[0], arr[2], 0]); return { task: "下面 C++ 代码输出什么？", code: `#include <iostream>\nusing namespace std;\nint main(){ int a[3]={${arr.join(",")}}; int *p=a; cout<<p[1]<<endl; return 0; }`, ...c, hint: "p[1] 就是 a[1]。" }; },
  "引用": () => { const v = int(5, 50); const c = uniqChoices(v, [v + 1, 0, v * 2]); return { task: "下面 C++ 代码输出什么？", code: `#include <iostream>\nusing namespace std;\nint main(){ int x=${v}; int &r=x; cout<<r<<endl; return 0; }`, ...c, hint: "引用 r 就是 x。" }; },
  "递归函数": () => { const n = int(3, 5); const fact = (x) => (x <= 1 ? 1 : x * fact(x - 1)); const c = uniqChoices(fact(n), [fact(n) + 1, n, n * n]); return { task: "下面 C++ 代码输出什么？", code: `#include <iostream>\nusing namespace std;\nint fact(int n){ return n<=1?1:n*fact(n-1); }\nint main(){ cout<<fact(${n})<<endl; return 0; }`, ...c, hint: "递归阶乘。" }; },
  "排序查找": () => { const arr = [5, 3, 8, 1]; const m = Math.min(...arr); const c = uniqChoices(m, [Math.max(...arr), arr[0], arr.reduce((a, b) => a + b, 0)]); return { task: "下面 C++ 代码输出什么？", code: `#include <iostream>\nusing namespace std;\nint main(){ int a[4]={${arr.join(",")}}; int m=a[0]; for(int i=1;i<4;i++) if(a[i]<m) m=a[i]; cout<<m<<endl; return 0; }`, ...c, hint: "求最小值。" }; },
  "字符串处理": () => { const s = pick(["icode", "python", "blockly", "judge"]); const c = uniqChoices(s.length, [s.length - 1, s.length + 1, 0]); return { task: "下面 C++ 代码输出什么？", code: `#include <iostream>\n#include <string>\nusing namespace std;\nint main(){ string s="${s}"; int c=0; for(char ch:s) c++; cout<<c<<endl; return 0; }`, ...c, hint: "字符个数等于串长。" }; },
  "结构体与指针": () => { const v = int(10, 99); const c = uniqChoices(v * 2, [v, v + 1, 0]); return { task: "下面 C++ 代码输出什么？", code: `#include <iostream>\nusing namespace std;\nstruct P{ int x; };\nint main(){ P p; p.x=${v}; P *q=&p; cout<<q->x*2<<endl; return 0; }`, ...c, hint: "q->x*2。" }; },
  "动态数组vector": () => { const a = int(3, 6); const b = int(3, 6); const c = uniqChoices(a + b, [a * b, Math.max(a, b), Math.min(a, b)]); return { task: "下面 C++ 代码输出什么？", code: `#include <iostream>\n#include <vector>\nusing namespace std;\nint main(){ vector<int> v; for(int i=0;i<${a};i++) v.push_back(i); for(int i=0;i<${b};i++) v.push_back(0); cout<<v.size()<<endl; return 0; }`, ...c, hint: "共 a+b 个元素。" }; },
  "STL算法": () => { const arr = [3, 7, 1, 9]; const s = arr.reduce((x, y) => x + y, 0); const m = Math.min(...arr); const c = uniqChoices(Math.max(s, m), [m, s, Math.max(...arr)]); return { task: "下面 C++ 代码输出什么？", code: `#include <iostream>\n#include <algorithm>\nusing namespace std;\nint main(){ int a[4]={${arr.join(",")}}; int s=0; for(int i=0;i<4;i++) s+=a[i]; cout<<max(s, *min_element(a,a+4))<<endl; return 0; }`, ...c, hint: "max(和, 最小值)。" }; },
  "二分查找": () => { const arr = [1, 3, 5, 7, 9]; const idx = int(0, 4); const c = uniqChoices(arr[idx], [arr[Math.min(idx + 1, 4)], arr[0], arr[4]]); return { task: "下面 C++ 代码输出什么？", code: `#include <iostream>\nusing namespace std;\nint main(){ int a[5]={${arr.join(",")}}; int t=${arr[idx]}; int l=0,r=4,ans=-1; while(l<=r){int m=(l+r)/2; if(a[m]==t){ans=m;break;} if(a[m]<t) l=m+1; else r=m-1;} cout<<ans<<endl; return 0; }`, ...c, hint: "二分查找返回下标。" }; },
  "冒泡排序": () => { const arr = [5, 1, 4]; const first = Math.min(...arr); const c = uniqChoices(first, [Math.max(...arr), arr[1], arr[2]]); return { task: "冒泡排序后，数组的第一个元素是什么？", code: `// 冒泡排序 ${JSON.stringify(arr)}\n// 排序后 arr[0] = ?`, choices: c.choices, answer: c.answer, hint: "升序后最小值在首位。" }; },
  "选择排序": () => { const arr = [4, 9, 2]; const last = Math.max(...arr); const c = uniqChoices(last, [Math.min(...arr), arr[0], arr[1]]); return { task: "选择排序（升序）后，最后一个元素是什么？", code: `// 选择排序 ${JSON.stringify(arr)}\n// 排序后 arr[2] = ?`, choices: c.choices, answer: c.answer, hint: "升序后最大值在末尾。" }; },
  "计数与标记": () => { const arr = [1, 2, 2, 3, 3, 3]; const c2 = arr.filter((x) => x === 3).length; const c = uniqChoices(c2, [c2 + 1, c2 - 1, 0]); return { task: "下面 C++ 代码输出什么？（统计 3 出现次数）", code: `#include <iostream>\nusing namespace std;\nint main(){ int a[6]={${arr.join(",")}}; int cnt=0; for(int i=0;i<6;i++) if(a[i]==3) cnt++; cout<<cnt<<endl; return 0; }`, ...c, hint: "数 3 的个数。" }; },
  "快速排序思想": () => { const arr = [4, 1, 3, 2]; const m = arr.slice().sort((a, b) => a - b)[1]; const c = uniqChoices(m, [arr[0], arr[3], Math.min(...arr)]); return { task: "快速排序（升序）后，第二个元素是什么？", code: `// 快速排序 ${JSON.stringify(arr)}`, choices: c.choices, answer: c.answer, hint: "升序第 2 小。" }; },
  "图的表示": () => { const deg = int(2, 5); const c = uniqChoices(deg, [deg + 1, deg - 1, 0]); return { task: "下面 C++ 代码输出什么？（输出一行边数）", code: `#include <iostream>\nusing namespace std;\nint main(){ int E=${deg}; int V=${deg + 1}; cout<<E<<endl; return 0; }`, ...c, hint: "直接输出 E。" }; },
  "广度优先": () => { const arr = [1, 2, 3]; const last = arr[arr.length - 1]; const c = uniqChoices(last, [arr[0], arr[1], 0]); return { task: "下面 C++ 代码输出什么？（BFS 依次访问输出最后一个）", code: `#include <iostream>\n#include <queue>\nusing namespace std;\nint main(){ queue<int> q; int d[3]={${arr.join(",")}}; for(int i=0;i<3;i++) q.push(d[i]); int last=q.front(); while(!q.empty()){ last=q.front(); q.pop(); } cout<<last<<endl; return 0; }`, ...c, hint: "先进先出，最后是队尾。" }; },
  "深度优先": () => { const arr = [1, 2, 3]; const first = arr[0]; const c = uniqChoices(first, [arr[1], arr[2], 0]); return { task: "下面 C++ 代码输出什么？（DFS 访问的第一个点）", code: `#include <iostream>\nusing namespace std;\nint d[3]={${arr.join(",")}}; int main(){ cout<<d[0]<<endl; return 0; }`, ...c, hint: "DFS 从起点开始。" }; },
  "动态规划一维": () => { const n = int(4, 7); const fib = (x) => { let a = 0, b = 1; for (let i = 0; i < x; i++) { [a, b] = [b, a + b]; } return a; }; const c = uniqChoices(fib(n), [fib(n) + 1, n, fib(n) - 1]); return { task: "下面 C++ 代码输出什么？（f(n) 为第 n 个斐波那契数，f(0)=0,f(1)=1）", code: `int f(int n){ if(n<=1) return n; return f(n-1)+f(n-2); }\n// cout<<f(${n})`, choices: c.choices, answer: c.answer, hint: "标准斐波那契。" }; },
  "动态规划二维": () => { const rows = int(2, 3), cols = int(2, 3); const c = uniqChoices(rows * cols, [rows + cols, rows - 1, cols - 1]); return { task: "下面 C++ 代码输出什么？（网格路径格子数）", code: `#include <iostream>\nusing namespace std;\nint main(){ int dp[${rows}][${cols}]; cout<<${rows}*${cols}<<endl; return 0; }`, ...c, hint: "格子总数。" }; },
  "贪心与背包": () => { const w = [2, 3], v = [3, 4]; const best = v[0] + v[1]; const c = uniqChoices(best, [v[0], v[1], Math.max(...v)]); return { task: "0/1 背包：两件物品重量 ${w}、价值 ${v}，容量足够全部装下，输出最大价值。", code: `// 贪心/0-1背包\n// 容量 >= ${w[0] + w[1]}，全部装下`, choices: c.choices, answer: c.answer, hint: "全部选上，价值相加。" }; },
};

/* ------------------- assemble 120 levels per track ------------------- */
const MAX_LEVEL = 120;
const PER_TIER = MAX_LEVEL / TIERS.length; // 24

function taxonomyLevels(bank, tableIdx) {
  const table = know.knowledgeData[tableIdx];
  const levels = [];
  for (let t = 0; t < TIERS.length; t++) {
    const tier = TIERS[t];
    const cats = table.filter((row) => pointsOf(row, tier).length > 0);
    if (cats.length === 0) continue;
    for (let k = 0; k < PER_TIER; k++) {
      const row = cats[k % cats.length];
      const pts = pointsOf(row, tier);
      const point = pts[k % pts.length];
      const key = Object.keys(bank).find((bk) => point === bk || point.includes(bk) || bk.includes(point));
      const gen = key ? bank[key] : null;
      const id = levels.length + 1;
      levels.push({ id, tier: t + 1, category: row.knowledge, point, ...(gen ? gen(id) : {}) });
    }
  }
  return levels;
}

function cppLevels(maxTopicTier) {
  const levels = [];
  for (let t = 1; t <= 5; t++) {
    for (let k = 0; k < PER_TIER; k++) {
      const pool = [];
      for (let tt = 1; tt <= Math.min(maxTopicTier, 5); tt++) pool.push(...CPP_TOPICS[tt]);
      const topic = pool[k % pool.length];
      const gen = CPP[topic];
      const id = levels.length + 1;
      levels.push({ id, tier: t, category: topic, point: topic, ...(gen ? gen(id) : { task: `练习：${topic}` }) });
    }
  }
  return levels;
}

const tracks = {
  "26117701": { aliasName: "图形化小低组", kind: "blockly", make: () => taxonomyLevels(BLK, 0) },
  "26117702": { aliasName: "图形化小高组", kind: "blockly", make: () => taxonomyLevels(BLK, 1) },
  "26117711": { aliasName: "Python小高组", kind: "python", make: () => taxonomyLevels(PY, 2) },
  "26117712": { aliasName: "Python中学组", kind: "python", make: () => taxonomyLevels(PY, 3) },
  "26117721": { aliasName: "C++小学组", kind: "cpp", make: () => cppLevels(3) },
  "26117722": { aliasName: "C++中学组", kind: "cpp", make: () => cppLevels(5) },
};

const out = { maxLevel: MAX_LEVEL, tracks: {} };
for (const [gid, cfg] of Object.entries(tracks)) {
  seed = 20261018 + Number(gid.slice(-3));
  out.tracks[gid] = { aliasName: cfg.aliasName, kind: cfg.kind, levels: cfg.make() };
}
writeFileSync("app/data/levels.json", JSON.stringify(out));

// report coverage
let bad = 0;
for (const [gid, t] of Object.entries(out.tracks)) {
  const missing = t.levels.filter((l) => !l.task || !l.point).length;
  bad += missing;
  console.log(gid, t.aliasName.padEnd(12), t.kind.padEnd(8), "levels", t.levels.length, "| distinct points", new Set(t.levels.map((l) => l.point)).size, "| incomplete", missing);
}
console.log("total levels:", Object.values(out.tracks).reduce((a, t) => a + t.levels.length, 0), "| incomplete:", bad);
