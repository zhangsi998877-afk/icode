import os, glob, sys
from PIL import Image

def counts(path):
    im = Image.open(path).convert("RGB")
    im = im.resize((im.width//2, im.height//2))
    px = im.load(); W,H = im.size
    def blobs(pred, minpx=20, maxpx=2000):
        seen=set(); n=0
        for y in range(0,H,2):
            for x in range(0,W,2):
                if (x,y) in seen: continue
                r,g,b=px[x,y]
                if not pred(r,g,b): continue
                stack=[(x,y)]; seen.add((x,y)); comp=0
                while stack and comp<maxpx:
                    cx,cy=stack.pop(); comp+=1
                    for dx,dy in ((1,0),(-1,0),(0,1),(0,-1)):
                        nx,ny=cx+dx,cy+dy
                        if nx<0 or nx>=W or ny<0 or ny>=H or (nx,ny) in seen: continue
                        rr,gg,bb=px[nx,ny]
                        if pred(rr,gg,bb): seen.add((nx,ny)); stack.append((nx,ny))
                if comp>=minpx: n+=1
        return n
    cyan  = lambda r,g,b: b>190 and g>140 and r<140
    green = lambda r,g,b: g>190 and r<170 and b<170
    purp  = lambda r,g,b: 70<r<160 and 45<g<120 and 120<b<200 and b-g>40
    return blobs(cyan), blobs(green), blobs(purp)

target = (12, 5, 4)
rows=[]
for p in glob.glob("evidence/100-standing-audit/sweep-*/all-L*.png"):
    try:
        c = counts(p)
    except Exception as e:
        continue
    rows.append((p, c))
print("scanned", len(rows))
close = [r for r in rows if abs(r[1][0]-12)<=2 and abs(r[1][2]-4)<=1]
for p,c in sorted(close, key=lambda r:-r[1][2])[:40]:
    print(c, p)
