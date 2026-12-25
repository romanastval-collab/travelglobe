// Run with node tests/history_check.mjs from repo root. Only synthetic data is used.
import assert from 'node:assert/strict';
import fs from 'node:fs';
import {test} from 'node:test';
import {Store, makeBackupBlob, restoreBackup, previewBackup} from '../js/store.js';
const {catalog}=JSON.parse(fs.readFileSync(new URL('../data/catalog.json',import.meta.url)));
const rows=(n,f)=>Array.from({length:n},(_,i)=>f(i));
const point=i=>({name:'City'+i,lat:45+i/100000,lon:8});
const mem=new Map();
let full=false;
globalThis.localStorage={
 getItem:k=>mem.get(k)??null,
 setItem(k,v){if(full)throw new DOMException('Full','QuotaExceededError');mem.set(k,v)},
 removeItem:k=>mem.delete(k)
};
globalThis.dispatchEvent=()=>true;
const photos={cache:[],snapshot:async()=>[],removeWhere:async()=>{},replaceAll:async()=>{},clearTrash:async()=>{}};
const base=()=>({notesV:1,homes:[],countries:[{id:'380',status:'visited',cities:[point(0)],places:[]}]});
const fields=[
 ['cities',3000,(d,c,n)=>c.cities=rows(n,point),d=>d.countries[0].cities],
 ['places',3000,(d,c,n)=>c.places=rows(n,i=>({...point(i),id:'p'+i})),d=>d.countries[0].places],
 ['trips',200,(d,c,n)=>c.cities[0].trips=rows(n,i=>({y:2000+Math.floor(i/12),m:i%12+1})),d=>d.countries[0].cities[0].trips],
 ['homes',200,(d,c,n)=>d.homes=rows(n,i=>({id:'h'+i,city:'Home'+i,iso2:'IT',lat:45,lon:8,from:2010,to:2011})),d=>d.homes],
 ['notes',300,(d,c,n)=>c.cities[0].notes=rows(n,i=>({id:'n'+i,text:'Note '+i})),d=>d.countries[0].cities[0].notes]
];
for(const [label,limit,put,get] of fields)for(const n of [limit-1,limit,limit+1]){
 test(label+' '+n+' reload and backup',async()=>{
  mem.clear();
  const d=base();put(d,d.countries[0],n);
  const store=new Store(catalog);
  store.data=d;
  assert.ok(store.save());
  const file=JSON.parse(await (await makeBackupBlob(store,photos,{noPhotos:true})).text());
  assert.equal(get(file.data).length,n);
  const loaded=new Store(catalog);
  assert.equal(get(loaded.data).length,n);
  if(label==='cities'||label==='places')assert.equal(previewBackup(file,loaded)[label],n);
  const old=structuredClone(get(loaded.data));
  loaded.replace(base());
  await restoreBackup(file,loaded,photos);
  assert.deepEqual(get(new Store(catalog).data),old);
 });
}
test('oversize import refuses before photo changes',async()=>{
 mem.clear();const store=new Store(catalog);store.replace(base());
 for(const key of ['cities','places']){
  const data=base();data.countries[0][key]=Array(20001).fill(point(0));
  let touched=false;
  await assert.rejects(restoreBackup(data,store,{snapshot(){touched=true}}),/слишком большой/);
  assert.equal(touched,false);assert.equal(store.cityCount,1);
 }
});
test('quota failure rolls back the profile and requests photo rollback',async()=>{
 mem.clear();const store=new Store(catalog);store.replace(base());const before=JSON.stringify(store.data);
 const data=base();data.countries[0].cities.push(point(1));
 const previous=[{id:'synthetic'}];let rollback=false;
 full=true;
 try{await assert.rejects(restoreBackup(data,store,{...photos,snapshot:async()=>previous,replaceAll:async x=>{rollback=x===previous}}),/места/)}
 finally{full=false}
 assert.ok(rollback);assert.equal(JSON.stringify(store.data),before);assert.equal(new Store(catalog).cityCount,1);
});
