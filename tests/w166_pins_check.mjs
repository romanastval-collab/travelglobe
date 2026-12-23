// W-166: country flags departing groups must not disappear behind an adjacent flag.
// Real drawPins + Canvas2D, independent of Playwright; requires @napi-rs/canvas as geo_tap_hit_check.mjs does.
import assert from 'node:assert/strict';
import { createRequire } from 'node:module';
import { readFileSync } from 'node:fs';
import { test } from 'node:test';
const require=createRequire(import.meta.url);
const {createCanvas,Path2D,Image}=require('@napi-rs/canvas');
const el={dataset:{},style:{setProperty(){}},classList:{toggle(){},add(){},remove(){}}};
globalThis.document={documentElement:el,body:el,querySelector:()=>null,getElementById:()=>null,createElement:()=>createCanvas(393,852)};
globalThis.localStorage={getItem:()=>null,setItem(){},removeItem(){}};
globalThis.matchMedia=()=>({matches:false,addEventListener(){}});globalThis.location={search:''};globalThis.window=globalThis;
globalThis.devicePixelRatio=1;globalThis.Path2D=Path2D;globalThis.Image=Image;
const {Globe}=await import('../js/globe.js'); const {applyPass}=await import('../js/pass.js'); const {setLook}=await import('../js/theme.js');
applyPass();setLook({shape:'flag'},{save:false});
const rd=p=>JSON.parse(readFileSync(new URL('../'+p,import.meta.url),'utf8'));
const caps=rd('data/capitals.json'), data=rd('tests/fixtures/pins_seoul.json').data;
function globe(){const g=new Globe(createCanvas(393,852));Object.assign(g,{w:393,h:852,cx:196.5,cy:426,baseR:172.92,curv:1,mapMode:false,dropMode:true,showLabels:false,textured:false,home:null});g.pins=data.countries.map(c=>({lon:caps[c.iso2][1],lat:caps[c.iso2][0],country:c.id,iso:c.iso2.toLowerCase(),label:c.name,capDrop:true,key:true,n:c.cities.length}));return g;}
const drawn=g=>({drops:g._drawnPins.filter(d=>d.pin.kind==='drop'&&!d.pin.edge&&!d.pin.fan),groups:g._drawnPins.filter(d=>d.pin.kind==='cluster')});
function coverage(g){const {drops,groups}=drawn(g);for(const p of g.pins){const q=g.project(p.lon,p.lat);if(q.z<=.15||q.x<40||q.x>353||q.y<40||q.y>812)continue;assert.ok(drops.some(d=>d.pin.country===p.country)||groups.some(d=>d.pin.members.some(x=>x.country===p.country))||drops.some(d=>Math.hypot((d.pin.sx??d.x)-q.x,(d.pin.sy??d.y)-q.y)<8),`missing ${p.country} at ${g.lon0}`);}}
test('Korea flying from former cluster near Beijing remains represented in the draw layer',()=>{
  const g=globe();g.pins=g.pins.filter(p=>['410','156'].includes(p.country));Object.assign(g,{lon0:100,lat0:35,k:1,interacting:false,moving:false});g.frame();g.drawPins(g.ctx);
  assert.equal(drawn(g).drops.length,2,'two separate destinations');
  const cn=g.pins.find(p=>p.country==='156');g._grpFrom.set('410',{t0:performance.now(),ll:[cn.lon,cn.lat]});
  g.drawPins(g.ctx);assert.ok(drawn(g).drops.some(p=>p.pin.country==='410'),'Korea is not hidden during the split');
  g._grpFrom.set('offscreen',{t0:performance.now()-1000,ll:[0,0]});g.drawPins(g.ctx);assert.equal(g._grpFrom.has('offscreen'),false,'expired offscreen animation is removed');
});
test('fixture countries represented through a full 36-frame rotation with and without motion',()=>{
  const g=globe();for(let lon=-180;lon<180;lon+=20)for(const busy of [true,false]){Object.assign(g,{lon0:lon,lat0:35,k:1,interacting:busy,moving:busy});g.frame();g.drawPins(g.ctx);if(!busy){for(let i=0;i<2;i++)g.drawPins(g.ctx);}coverage(g);}
});
