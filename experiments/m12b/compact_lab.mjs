// Optional isolated build-only probe. No identifier mangling, no compression,
// no shader/source asset modifications; originals remain readable in source.
// Usage: node compact_lab.mjs <M12b preview> <new empty path> <terser package dir>
import fs from 'node:fs/promises';
import path from 'node:path';
import {createRequire} from 'node:module';
import {gzipSync} from 'node:zlib';
import {createHash} from 'node:crypto';
const [input,dest,pkg]=process.argv.slice(2);if(!input||!dest||!pkg)throw Error('arguments');
const require=createRequire(path.join(path.resolve(pkg),'package.json'));
const {minify}=require('terser');
const version=require('terser/package.json').version;
if(version!=='5.44.1')throw Error('Terser version mismatch: '+version);
try{await fs.access(dest);throw Error('destination exists');}catch(e){if(e.code!=='ENOENT')throw e;}
await fs.cp(input,dest,{recursive:true,errorOnExist:true});
const names=['app','globe','fields','geo10','theme','pass','store','cards','earth','sky401','navicons','tabbar','geo'];
const sha=x=>createHash('sha256').update(x).digest('hex');
const report={tool:'terser@'+version,settings:{compress:false,mangle:false,comments:'some',module:true},modules:[],status:'isolated lab, not a release'};
for(const name of names){
 const f=path.join(dest,'js',name+'.js');let src=await fs.readFile(f,'utf8');
 if(name==='app')src=src.replace("403-visual-m12b-preview","403-visual-m12b-compact-preview");
 const out=await minify(src,{module:true,compress:false,mangle:false,format:{comments:'some',quote_style:1,ascii_only:false}});
 if(!out.code)throw Error('empty '+name);
 await fs.writeFile(f,out.code+'\n');
 const a=Buffer.from(src),b=Buffer.from(out.code+'\n');
 report.modules.push({name,rawBefore:a.length,rawAfter:b.length,gzipBefore:gzipSync(a).length,gzipAfter:gzipSync(b).length,shaBefore:sha(a),shaAfter:sha(b)});
}
// service worker still asserts the actual literal version in compact app.js
const app=await fs.readFile(path.join(dest,'js/app.js'),'utf8');
const marker="const VERSION='403-visual-m12b-compact-preview';";
if(!app.includes(marker))throw Error('unexpected compact version literal');
const sw=path.join(dest,'sw.js');let s=await fs.readFile(sw,'utf8');
s=s.replace('403-visual-m12b-preview','403-visual-m12b-compact-preview');
const check=".includes(`const VERSION = '${V}';`)";
if(!s.includes(check))throw Error('version guard missing');
s=s.replace(check,".includes(`const VERSION='${V}';`)");
await fs.writeFile(sw,s);
report.total=report.modules.reduce((t,x)=>{for(const k of ['rawBefore','rawAfter','gzipBefore','gzipAfter'])t[k]=(t[k]||0)+x[k];return t;},{});
await fs.writeFile(path.join(dest,'M12B-COMPACT-LAB.json'),JSON.stringify(report,null,2));
console.log(JSON.stringify(report.total));
