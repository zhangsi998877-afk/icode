import fs from "fs";

const B64 = "ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz0123456789+/";
export function decodeUuid(u) {
  if (typeof u !== "string" || u.length !== 22) return u;
  const t = [];
  t[0] = u[0]; t[1] = u[1];
  for (let i = 2, j = 2; i < 22; i += 2) {
    const l = B64.indexOf(u[i]), r = B64.indexOf(u[i + 1]);
    t[j++] = (l >> 2).toString(16);
    t[j++] = (((l & 3) << 2) | (r >> 4)).toString(16);
    t[j++] = (r & 0xF).toString(16);
  }
  return t.join("");
}
export const dash = (u) => `${u.slice(0, 8)}-${u.slice(8, 12)}-${u.slice(12, 16)}-${u.slice(16, 20)}-${u.slice(20)}`;

const KEYS = new Set(["size", "format", "filter", "repeat", "rotate", "xy", "orig", "offset", "index", "pma"]);

export function parseAtlasRecords(text) {
  const records = [];
  let cur = null;
  for (const raw of text.split(/\r?\n/)) {
    if (raw.trim() === "") continue;
    const line = raw.trim();
    const colon = line.indexOf(":");
    const key = colon > 0 ? line.slice(0, colon).trim() : null;
    if (key && KEYS.has(key)) {
      if (!cur) cur = { name: "", props: {} };
      cur.props[key] = line.slice(colon + 1).trim();
      continue;
    }
    if (cur) records.push(cur);
    cur = { name: line, props: {} };
  }
  if (cur) records.push(cur);
  return records.filter((r) => r.name !== "");
}

export function parseAtlas(text) {
  const records = parseAtlasRecords(text);
  const pages = [];
  let page = null;
  for (const r of records) {
    if (Object.keys(r.props)[0] === "size" || !page) { page = { name: r.name, size: r.props.size || null, regions: [] }; pages.push(page); continue; }
    page.regions.push(r);
  }
  return pages;
}

export const regionArea = (r) => {
  const s = String((r.props && r.props.size) || "0,0").split(",").map(Number);
  return (s[0] || 0) * (s[1] || 0);
};

// Region names in these atlases are "<prefix><number>" animation frames (w_0000,
// p_0002, 10004, 1, ...). Split at the TRAILING digit run; a purely numeric name
// gets a shared synthetic prefix so 1/2/3/4 group together.
export function splitNum(name) {
  const i = name.search(/\d+$/);
  if (i < 0) return { prefix: "\u0000lit\u0000" + name, num: null };
  const num = parseInt(name.slice(i), 10);
  return { prefix: i > 0 ? name.slice(0, i) : "\u0000int\u0000", num };
}

export function groupRegions(regions) {
  const buckets = new Map();
  for (const r of regions) {
    const { prefix, num } = splitNum(r.name);
    if (!buckets.has(prefix)) buckets.set(prefix, []);
    buckets.get(prefix).push({ ...r, num });
  }
  const runs = [], statics = [];
  for (const [, list] of buckets) {
    if (list.length >= 3) {
      list.sort((a, b) => a.num - b.num);
      const gaps = list.slice(1).map((r, i) => r.num - list[i].num);
      const step = Math.min(...gaps);
      if (step > 0 && gaps.every((g) => g % step === 0)) { runs.push(list); continue; }
    }
    statics.push(...list);
  }
  runs.sort((a, b) => b.reduce((s, r) => s + regionArea(r), 0) - a.reduce((s, r) => s + regionArea(r), 0));
  return { runs, statics };
}

export function synthesizeSkeleton(pages, animNames) {
  const page = pages[0];
  const regions = page ? page.regions.slice() : [];
  const { runs, statics } = groupRegions(regions);
  const rest = statics.slice().sort((a, b) => regionArea(b) - regionArea(a));
  const body = rest.shift() || null;
  const details = rest;

  const bones = [{ name: "root" }];
  const slots = [];
  const skins = { default: {} };
  let si = 0;
  const addStatic = (region) => {
    const slot = "s" + si++;
    bones.push({ name: "b" + slot, parent: "root" });
    slots.push({ name: slot, bone: "b" + slot, attachment: region.name });
    skins.default[slot] = { [region.name]: { x: 0, y: 0 } };
  };
  if (body) addStatic(body);
  for (const d of details) addStatic(d);

  const frames = Math.max(1, ...runs.map((r) => r.length));
  const slotTimeline = {};
  for (const run of runs) {
    const slot = "s" + si++;
    bones.push({ name: "b" + slot, parent: "root" });
    slots.push({ name: slot, bone: "b" + slot, attachment: run[0].name });
    const att = {};
    for (const r of run) att[r.name] = { x: 0, y: 0 };
    skins.default[slot] = att;
    const steps = Math.max(1, Math.round(frames / run.length));
    slotTimeline[slot] = {
      attachment: run.map((r, i) => (i === 0 ? { time: 0, name: r.name } : { time: Number(((i * steps) / frames).toFixed(4)), name: r.name })),
    };
  }

  const animations = {};
  const payload = Object.keys(slotTimeline).length ? { slots: slotTimeline } : { slots: {} };
  for (const n of animNames) animations[n] = JSON.parse(JSON.stringify(payload));

  const size = String((page && page.size) || "0,0").split(",").map(Number);
  return {
    skeleton: { hash: "", spine: "3.5.51", x: 0, y: 0, width: size[0] || 0, height: size[1] || 0, images: "./" },
    bones, slots, skins, animations,
  };
}

export function firstPageText(text) {
  const pages = parseAtlas(text);
  if (pages.length <= 1) return text;
  const lines = text.split(/\r?\n/);
  const cut = lines.findIndex((l, i) => i > 0 && l.trim() === pages[1].name);
  return cut > 0 ? lines.slice(0, cut).join("\n") + "\n" : text;
}
