"""Experimental overview from the shipped base. Not a substitute for authoritative geometry.
Retain all country IDs; never interpolate ID or lake sentinel. Reproducible, lossless WebP.
Run from repo root: python experiments/overview/build_overview.py
"""
from pathlib import Path
import json, io, hashlib
import numpy as np
from PIL import Image

ROOT=Path(__file__).resolve().parents[2]
src=ROOT/'img/fv4/base.webp'
meta=json.loads((ROOT/'img/fv4/blocks.json').read_text())['pk']['base']
raw=src.read_bytes()
halves=[]
for i in range(2):
    a,b,c,d=meta[f'b{i}']
    rgb=np.array(Image.open(io.BytesIO(raw[a:a+b])).convert('RGB'))
    g=np.array(Image.open(io.BytesIO(raw[c:c+d])).convert('RGB'))[:,:,0]
    rgb[:,:,1]=np.where(rgb[:,:,1]>127,255,np.minimum(g,254))
    halves.append(rgb)
full=np.concatenate(halves,axis=1)
assert full.shape==(2048,4096,3)
ids=full[:,:,0]
# Each candidate is one of the source texels in its 2x2 cell. Prefer the
# categorical mode, with a fixed, deterministic tie break.
samples=np.stack([full[0::2,0::2],full[0::2,1::2],full[1::2,0::2],full[1::2,1::2]],axis=2)
r=samples[:,:,:,0]
votes=(r[:,:,:,None]==r[:,:,None,:]).sum(axis=3)
pick=votes.argmax(axis=2)
selected=np.take_along_axis(r,pick[:,:,None],axis=2)[:,:,0].copy()
before=np.bincount(ids.ravel(),minlength=256)
after=np.bincount(selected.ravel(),minlength=256)
initial_missing=[int(x) for x in np.flatnonzero((before>0)&(after==0))]
# Give each missing territory a representative cell containing one of its
# original texels. Never replace the last cell of any other territory.
for i in sorted(initial_missing,key=lambda i:(before[i],i)):
    ys,xs=np.where(np.any(r==i,axis=2))
    choices=[]
    for y,x in zip(ys,xs):
        old=int(selected[y,x])
        if after[old]>1:
            support=int(np.sum(r[y,x]==i))
            choices.append((-support,0 if old==0 else 1,-int(after[old]),int(y),int(x)))
    if not choices:raise RuntimeError('No valid representative for territory '+str(i))
    _,_,_,y,x=min(choices)
    old=int(selected[y,x]);selected[y,x]=i;after[old]-=1;after[i]+=1
assert all(after[i]>0 for i in np.flatnonzero(before))
# G has two disjoint semantics; never average the 255 lake sentinel with
# elevation/depth, and only sample G from the selected territory.
same=r==selected[:,:,None]
lake=samples[:,:,:,1]==255
lake_selected=((same&lake).sum(axis=2)*2>same.sum(axis=2)) & (selected!=0)
valid=same&(~lake)
count=valid.sum(axis=2)
gs=((samples[:,:,:,1].astype(np.uint16)*valid).sum(axis=2)+count//2)//np.maximum(1,count)
gs=np.where(lake_selected,255,np.minimum(gs,254))
# Base B is coverage, not an identifier: area-weighted coverage.
bs=(samples[:,:,:,2].astype(np.uint16).sum(axis=2)+2)//4
overview=np.stack([selected,gs.astype(np.uint8),bs.astype(np.uint8)],axis=2)
dest=ROOT/'img/fv4/overview2048.webp'
Image.fromarray(overview).save(dest,lossless=True,method=6,exact=True)
assert np.array_equal(np.array(Image.open(dest).convert('RGB')),overview)
expanded=overview.repeat(2,axis=0).repeat(2,axis=1)
names={v:k for k,v in json.loads((ROOT/'img/fields_ids.json').read_text()).items()}
summary={
 'source_sha256':hashlib.sha256(raw).hexdigest(),
 'overview_sha256':hashlib.sha256(dest.read_bytes()).hexdigest(),
 'source_bytes':len(raw),'overview_bytes':dest.stat().st_size,
 'source_distinct_ids':int(np.count_nonzero(before)),
 'overview_distinct_ids':int(np.count_nonzero(after)),
 'naive_mode_missing':[names.get(i,str(i)) for i in initial_missing],
 'lost_ids':[names.get(int(i),str(i)) for i in np.flatnonzero((before>0)&(after==0))],
 'id_changed_pct':100*float(np.mean(ids!=expanded[:,:,0])),
 'land_water_changed_pct':100*float(np.mean((ids==0)!=(expanded[:,:,0]==0))),
 'lake_sentinel_changed_pct':100*float(np.mean(((ids!=0)&(full[:,:,1]==255))!=((expanded[:,:,0]!=0)&(expanded[:,:,1]==255)))),
 'note':'Data experiment only. Retaining identifiers does not guarantee exact area, borders or tap behavior.'
}
print(json.dumps(summary,ensure_ascii=False,indent=2))
(ROOT/'experiments/overview/overview2048-report.json').write_text(json.dumps(summary,ensure_ascii=False,indent=2)+'\n')
