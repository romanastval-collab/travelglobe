#!/usr/bin/env python3
"""Verify frozen M12k asset inventory and every declared packed WebP segment."""
import argparse,hashlib,json,re,struct,sys
from pathlib import Path
sys.path.insert(0,str(Path(__file__).resolve().parents[1]/"m14"))
from common import MANIFEST
def webp_size(data):
    if data[:4]!=b'RIFF' or data[8:12]!=b'WEBP' or struct.unpack_from('<I',data,4)[0]+8!=len(data):
        raise ValueError('Invalid RIFF WebP extent')
    i=12
    sizes=[]
    while i+8<=len(data):
        kind=data[i:i+4];n=struct.unpack_from('<I',data,i+4)[0];j=i+8
        if j+n>len(data):raise ValueError('Invalid WebP chunk extent')
        c=data[j:j+n]
        if kind==b'VP8X':
            if len(c)!=10:raise ValueError('Invalid VP8X')
            sizes.append((1+int.from_bytes(c[4:7],'little'),1+int.from_bytes(c[7:10],'little')))
        elif kind==b'VP8L':
            if len(c)<5 or c[0]!=0x2f:raise ValueError('Invalid VP8L')
            v=int.from_bytes(c[1:5],'little')
            sizes.append(((v&0x3fff)+1,((v>>14)&0x3fff)+1))
        elif kind==b'VP8 ':
            if len(c)<10 or c[3:6]!=b'\x9d\x01\x2a':raise ValueError('Invalid VP8')
            sizes.append((struct.unpack_from('<H',c,6)[0]&0x3fff,struct.unpack_from('<H',c,8)[0]&0x3fff))
        i=j+n+(n&1)
    if i!=len(data) or not sizes or any(s!=sizes[0] for s in sizes):raise ValueError('Inconsistent WebP dimensions')
    return sizes[0]
def audit(root):
    root=root.resolve()
    for rel,sha in MANIFEST.items():
        p=root/rel
        if not p.is_file() or p.is_symlink() or hashlib.sha256(p.read_bytes()).hexdigest()!=sha:
            raise ValueError('Frozen asset mismatch: '+rel)
    idx=json.loads((root/'img/fv4/blocks.json').read_text())
    expected={'base':{'b0','b1'}}
    expected.update({f't_{x}_{y}':{f'{x}_{y}'} for x,y in idx['blocks']})
    expected.update({name:{f'{x}_{y}' for x,y in coords if x is not None} for name,coords in idx['l2']['files']})
    assert set(idx['pk'])==set(expected),'Unexpected packed atlas list'
    segments=0;packed_bytes=0
    for name,pairs in idx['pk'].items():
        assert set(pairs)==expected[name],name
        data=(root/f'img/fv4/{name}.webp').read_bytes()
        packed_bytes+=len(data);ranges=[]
        for key,(a,b,c,d) in pairs.items():
            for offset,length in [(a,b),(c,d)]:
                assert isinstance(offset,int) and isinstance(length,int) and 0<=offset<offset+length<=len(data),(name,key)
                assert webp_size(data[offset:offset+length])==(2048,2048),(name,key)
                ranges.append((offset,offset+length));segments+=1
        ranges.sort();assert ranges[0][0]==0 and ranges[-1][1]==len(data),name
        assert all(x[1]==y[0] for x,y in zip(ranges,ranges[1:])),name
    heights={}
    for rel,dim in [('img/hl6-2048.webp',(2048,1024)),('img/hl6-2048-packed-experiment.webp',(2048,1024)),('img/ice6.webp',(2048,1024)),*[(f'img/pk/{region}.webp',(1024,2048)) for region in ('alps','himalaya','andes')]]:
        b=(root/rel).read_bytes();assert webp_size(b)==dim,rel
        heights[rel]={'dimensions':dim,'bytes':len(b)}
    g=json.loads((root/'data/geo/index.json').read_text());geo=[]
    for level,info in g['lod'].items():
        for key in info['cells']:
            rel=f'data/geo/c{level}_{key}.json'
            data=json.loads((root/rel).read_text());assert isinstance(data,dict),rel;geo.append(rel)
    json.loads((root/'data/geo/rivers-eu.json').read_text())
    sw=(root/'sw.js').read_text()
    raster=set(re.search(r"const FLAG_RASTER = new Set\('([^']+)'",sw).group(1).split())
    codes=re.search(r"const FLAG_CODES = '([^']+)'",sw).group(1).split()
    flags=[f'img/flags-svg/{shape}/{code}.{"webp" if code in raster else "svg"}' for code in codes for shape in ('4x3','1x1')]
    missing=[f for f in flags if not (root/f).is_file()]
    # QA kit is deliberately not a full app distribution. Missing optional flags
    # are a coverage gap, not failure of original production file delivery.
    return {'status':'static-asset-audit-not-device-qa','shaVerified':len(MANIFEST),'packedFiles':len(expected),
            'packedSegments':segments,'packedBytes':packed_bytes,'heights':heights,'geoCells':len(geo),
            'flagsExpected':len(flags),'flagsPresent':len(flags)-len(missing),'flagsMissing':missing,
            'limit':'WebP container dimensions/byte ranges only; not decoded pixel equality or physical performance. No asset modification.'}
if __name__=='__main__':
    p=argparse.ArgumentParser(description=__doc__);p.add_argument('source',type=Path);p.add_argument('--out',type=Path);a=p.parse_args()
    r=audit(a.source)
    if a.out:a.out.write_text(json.dumps(r,indent=2))
    print(json.dumps({k:v for k,v in r.items() if k!='flagsMissing'},indent=2))
