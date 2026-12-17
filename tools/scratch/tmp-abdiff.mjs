import fs from "node:fs";
import { decodePng } from "./lib/png.mjs";
import { crop, encodePng } from "./lib/crop-png.mjs";
const [tag,g,l]=process.argv.slice(2);
const OUT="evidence/99-ship-focus";
const a=decodePng(fs.readFileSync(`${OUT}/${tag}-${g}-L${l}-shotA.png`));
const b=decodePng(fs.readFileSync(`${OUT}/${tag}-${g}-L${l}-shotB.png`));
const W=a.width,H=a.height;
const mask=Buffer.alloc(W*H);
let n=0,minX=1e9,minY=1e9,maxX=-1,maxY=-1;
for(let y=0;y<H;y++)for(let x=0;x<W;x++){const i=(y*W+x)*4;
  const dd=Math.abs(a.data[i]-b.data[i])+Math.abs(a.data[i+1]-b.data[i+1])+Math.abs(a.data[i+2]-b.data[i+2])+Math.abs(a.data[i+3]-b.data[i+3]);
  if(dd>24){mask[y*W+x]=1;n++;if(x<minX)minX=x;if(x>maxX)maxX=x;if(y<minY)minY=y;if(y>maxY)maxY=y;}}
console.log("changed",n,"of",W*H,"bbox",minX,minY,maxX-minX+1,maxY-minY+1);
const dd2=Buffer.alloc(W*H*4);
for(let i=0;i<W*H;i++){const on=mask[i];const j=i*4;
  dd2[j]=on?255:a.data[j];dd2[j+1]=on?0:a.data[j+1];dd2[j+2]=on?0:a.data[j+2];dd2[j+3]=255;}
fs.writeFileSync(`${OUT}/${tag}-${g}-L${l}-shipdiff.png`, encodePng(W,H,dd2));
const x=minX,y=minY,w=maxX-minX+1,h=maxY-minY+1;
const S=Math.max(2,Math.min(7,Math.floor(320/Math.max(w,h))));
const z=crop({w:W,h:H,px:a.data},Math.max(0,x-40),Math.max(0,y-40),Math.min(W,w+80),Math.min(H,h+80),S);
fs.writeFileSync(`${OUT}/${tag}-${g}-L${l}-shipzoom.png`, encodePng(z.w,z.h,z.px));
console.log("zoom",S,"->",z.w+"x"+z.h);
