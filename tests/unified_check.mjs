import assert from 'node:assert/strict';
import fs from 'node:fs';
import {test} from 'node:test';
import {webcrypto} from 'node:crypto';
import {Store,cityTrips} from '../js/store.js';
globalThis.crypto??=webcrypto;
const {catalog}=JSON.parse(fs.readFileSync(new URL('../data/catalog.json',import.meta.url)));
const mem=new Map();
globalThis.localStorage={getItem:k=>mem.get(k)??null,setItem:(k,v)=>mem.set(k,v),removeItem:k=>mem.delete(k)};
globalThis.dispatchEvent=()=>true;
test('repeat visits and grouping survive reload',()=>{
 let s=new Store(catalog);
 const add=(name,visit)=>s.addCity('380',{name,lat:45,lon:8,trips:[{y:2024,m:5,visit}]});
 add('A','one');add('A','two');add('B','three');
 const entry=(name,i=0)=>{const x=s.city('380',name);return {x,t:cityTrips(x)[i]}};
 assert.equal(s.cityCount,2);
 assert.ok(s.linkVisits([entry('A'),entry('B')]));
 s=new Store(catalog);
 assert.ok(entry('A').t.journey);
 assert.equal(entry('A').t.journey,entry('B').t.journey);
 assert.equal(entry('A',1).t.visit,'two');
 assert.ok(s.linkVisits([entry('B')],true));
 s=new Store(catalog);
 assert.equal(entry('B').t.journey,undefined);
 assert.equal(cityTrips(entry('A').x).length,2);
});
test('passport grid fits every country count',()=>{
 const src=fs.readFileSync(new URL('../js/cards.js',import.meta.url),'utf8');
 const grid=Function('return '+src.match(/function travelGrid\(n\) \{[^]*?\n\}/)[0])();
 for(let n=1;n<=251;n++){
  const {cols,rows,cell}=grid(n);
  assert.ok(rows*cols>=n&&cols*cell<=924.001&&rows*cell<=382.001);
  if(n<=12)assert.equal(rows,1);
  if(n>=21&&n<=24)assert.equal(rows,2);
 }
 assert.equal(grid(37).cols,10);
});
