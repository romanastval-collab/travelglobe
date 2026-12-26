// Only low contour JSON; no view, user state or GPU work in the worker.
import { prepareRings } from './rings-core.js';
(async()=>{
  try{
    const response=await fetch(new URL('../data/borders-lo.json',import.meta.url));
    if(!response.ok)throw Error('borders '+response.status);
    const raw=await response.json(),t=performance.now(),rings=prepareRings(raw);
    const buffers=[];for(const rs of rings.values())for(const r of rs)buffers.push(r.xyz.buffer);
    postMessage({rings,prepareMs:performance.now()-t},buffers);
  }catch(e){postMessage({error:String(e)});}
})();
