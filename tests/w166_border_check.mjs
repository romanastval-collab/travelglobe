// W-166: regression of the short France/Belgium common edge at k 6.1–6.6.
// Real Natural Earth 1:10m data and the actual projection/stroke code; no WebGL/DOM browser required.
import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';
import { test } from 'node:test';
const root = new URL('../', import.meta.url);
globalThis.document = { querySelector: () => null, documentElement: { style: { setProperty() {} }, dataset: {} } };
globalThis.fetch = async p => ({ json: async () => JSON.parse(await readFile(new URL(p, root), 'utf8')) });
const { Detail } = await import('../js/geo10.js');
const { Globe } = await import('../js/globe.js');
const d = new Detail(); await d.ready;
const ids = Object.keys(d.idx.lod[1].cells).filter(k => { const b = d.idx.lod[1].cells[k]; return !(b[2] < -12 || b[0] > 42 || b[3] < 33 || b[1] > 68); }).map(k => '1:' + k);
ids.forEach(x => d.load(x));
for (let i=0; i<500 && ids.some(x => !d.cells.has(x)); i++) await new Promise(r=>setTimeout(r,10));
assert.ok(ids.every(x=>d.cells.has(x)), 'all real detail cells loaded');
const lines = d.borderLines(ids.map(x=>d.cells.get(x)),[-12,33,42,68]);
const short = lines.find(l=>l.n===2 && Math.abs((l.flat[0]+l.flat[2])/2-2.53)<1e-8 && Math.abs((l.flat[1]+l.flat[3])/2-51.076)<1e-8);
assert.ok(short, 'actual missing segment located');
class Path { constructor(){this.segments=[];} moveTo(x,y){this.p=[x,y];} lineTo(x,y){this.segments.push([this.p,[x,y]]);this.p=[x,y];} }
globalThis.Path2D = Path;
const strokes=[];
const ctx={globalAlpha:1,save(){},restore(){},stroke(path){strokes.push({path,alpha:this.globalAlpha});}};
const g=Object.assign(Object.create(Globe.prototype),{w:393,h:852,cx:196.5,cy:426,baseR:172.92,lon0:12,lat0:50,curv:1,mapMode:false,styles:new Map()});
g.frame();
d.visible=()=>ids; d.seamLinesAll=()=>({other:[],own:[]}); d.lakeClip=()=>{};
d._bdc={key:ids.join(',')+'|',box:null,lines:[short]};
function containsPoint(path,x,y){return path.segments.some(([a,b])=>{const dx=b[0]-a[0],dy=b[1]-a[1],t=Math.max(0,Math.min(1,((x-a[0])*dx+(y-a[1])*dy)/(dx*dx+dy*dy)));return Math.hypot(x-a[0]-t*dx,y-a[1]-t*dy)<2;});}
test('short border remains visible across the actual failing zoom range, with ordinary culling retained',()=>{
  for(const k of [6.1,6.14,6.25,6.3,6.42,6.58,6.6]){
    g.k=k; strokes.length=0; d._bdOn=true;d._bdT=performance.now()-1000;d._bdFade=1;
    assert.ok(g.R*short.sinRad<0.6); assert.equal(d.onScreen(g,short,g.R,g.cx,g.cy),false);
    d.drawBorders(ctx,g);const q=g.project(2.53,51.076);
    assert.ok(strokes.some(s=>s.alpha>=0.3 && containsPoint(s.path,q.x,q.y)),`missing border at k ${k}`);
  }
});
test('detail fade produces an intermediate frame even when GPU frame took longer than 200ms',()=>{
  g.k=6.3; d._bdOn=false;d.drawBorders(ctx,g);d._bdT=performance.now()-1000;
  d.drawBorders(ctx,g);assert.ok(d._bdFade>0 && d._bdFade<1);d.drawBorders(ctx,g);assert.equal(d._bdFade,1);
});

test('major rivers are available on cold pinch before any heavy detail cells are ready', async()=>{
  const original=[];
  for(const key of Object.keys(d.idx.lod[1].cells).sort()){
    const j=JSON.parse(await readFile(new URL(`data/geo/c1_${key}.json`,root),'utf8'));
    original.push(...(j.riv||[]).filter(r=>r[0][0]<=2.5));
  }
  assert.deepEqual(d.idx.majorRivers,original,'fallback is identical to LOD1 source data');
  assert.equal(d.majorRivers.length,original.length);
  d.frameCells=()=>null; d.bigCells=()=>null; d.eu=null;
  ctx.setLineDash=()=>{};g.k=2.6;strokes.length=0;ctx.globalAlpha=1;
  d.drawRivers(ctx,g,{scheme:{pass:false}});
  const refs=[];for(const r of d.majorRivers)for(let i=2;i+3<r.flat.length;i+=8){const p=g.project(r.flat[i],r.flat[i+1]);if(p.visible&&p.z>.2&&p.x>12&&p.x<g.w-12&&p.y>12&&p.y<g.h-12)refs.push(p);}
  assert.ok(refs.length>10,'visible references from real river data');
  for(const p of refs)assert.ok(strokes.some(s=>s.alpha>=.3&&containsPoint(s.path,p.x,p.y)),`river missing at ${p.x}, ${p.y}`);
});

test('cold zoom keeps raster borders until the vector topology actually exists', async()=>{
  const {runInNewContext}=await import('node:vm');
  const src=await readFile(new URL('../js/fields.js',import.meta.url),'utf8');
  const a=src.indexOf('function borderBlend('), b=src.indexOf('const U = [',a);
  assert.ok(a>=0 && b>a);
  const blend=runInNewContext(src.slice(a,b)+'\nborderBlend', {});
  for(const k of [1,4,8,16]){
    const g={k,hi:new Map(),detail:{_bdOn:false},_vbAll:false};
    assert.equal(blend(g,true,false).os,0);
    assert.equal(blend(g,true,false).bx,1);
    g._vbAll=true;
    assert.equal(blend(g,true,false).os,1);
    assert.equal(blend(g,true,false).bx,0);
  }
  assert.equal(blend({k:8,detail:{_bdOn:true}},true,false).bx,0);
});
