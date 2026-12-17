import fs from "node:fs";
const cold=JSON.parse(fs.readFileSync("evidence/127-hang-detect/deep/cold.json","utf8"));
const warm=JSON.parse(fs.readFileSync("evidence/127-hang-detect/deep/warm.json","utf8"));
const NOISE=new Set(["_id","_objFlags","__eventTargets","node","_parent"]);
const idx=(rows)=>{const o={};for(const r of rows)o[r.p]=r;return o;};
const A=idx(cold),B=idx(warm);
const out=[];
for(const k of Object.keys(A)){
  const a=A[k],b=B[k]; if(!b) continue;
  const diffs=[];
  for(const f of new Set([...Object.keys(a),...Object.keys(b)])){
    if(f==="__comps"||NOISE.has(f)) continue;
    const va=JSON.stringify(a[f]),vb=JSON.stringify(b[f]);
    if(va!==vb) diffs.push(f+": "+String(va).slice(0,80)+" => "+String(vb).slice(0,80));
  }
  if(diffs.length) out.push("NODE "+k+"\n   "+diffs.join("\n   "));
  const ca=a.__comps||[],cb=b.__comps||[];
  for(let i=0;i<Math.max(ca.length,cb.length);i++){
    const x=ca[i]||{},y=cb[i]||{};
    const cd=[];
    for(const f of new Set([...Object.keys(x),...Object.keys(y)])){
      if(NOISE.has(f)||f==="ctor") continue;
      const vx=JSON.stringify(x[f]),vy=JSON.stringify(y[f]);
      if(vx!==vy) cd.push(f+": "+String(vx).slice(0,90)+" => "+String(vy).slice(0,90));
    }
    if(cd.length) out.push("COMP "+k+" ["+(x.ctor||"?")+"]\n   "+cd.join("\n   "));
  }
}
console.log(out.join("\n").slice(0,7000));
console.log("---- meaningful diff blocks:", out.length);
