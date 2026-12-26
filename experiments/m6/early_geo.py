"""M6 optional exact geography preparse before app modules.
No approximation, no duplicated storage, and normal boot fallback.
"""
URLS=['data/catalog.json','data/borders-lo.json','data/capitals.json','data/population.json','data/area.json']
def early(s):
 return s+"""\n// M6: use promises for exact JSON while modules are loading. If the early
// script or any fetch fails, app boot follows its ordinary error path.
(()=>{
  if(window.top!==window.self)return;
  const files=['data/catalog.json','data/borders-lo.json','data/capitals.json','data/population.json','data/area.json'];
  const pending={};
  for(const u of files){
    const p=pending[u]=fetch(u).then(r=>{if(!r.ok)throw Error(u+': '+r.status);return r.json();}).then(v=>{performance.mark('w-m6-geo-'+u.split('/').pop());return v;});
    p.catch(()=>{});
  }
  window.__m6Geo=pending;
})();\n"""
def html(s):
 for u in URLS:
  a=f'<link rel="preload" href="{u}" as="fetch" crossorigin>\n';assert s.count(a)==1,u;s=s.replace(a,'')
 return s

def app(s):
 a="  const [catJson, lo, caps, pops, ars] = await Promise.all([\n";assert s.count(a)==1
 s=s.replace(a,"""  const m6Geo=window.__m6Geo;delete window.__m6Geo;
  const bootJSON=u=>m6Geo?.[u]?.catch(()=>getJSON(u))??getJSON(u);
  if(m6Geo)performance.mark('w-m6-geo-claimed');
"""+a)
 for u in URLS:
  a=f"getJSON('{u}')";assert s.count(a)>=1,u;s=s.replace(a,f"bootJSON('{u}')",1)
 return s
