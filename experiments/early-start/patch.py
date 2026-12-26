"""Experimental early decode overlay; does not modify app files.
It composes with the M2 packed height experiment (optional).
"""
from pathlib import Path
import sys
ROOT=Path(__file__).resolve().parents[2]
HERE=Path(__file__).resolve().parent
sys.path.insert(0,str(ROOT/'experiments'/'overview'))
from patch_height import render as render_height

def render(source: str, early=True, packed=True) -> str:
    s=render_height(source) if packed else source
    if not early:return s
    def rep(a,b):
        nonlocal s
        if s.count(a)!=1:raise RuntimeError('baseline changed: '+a[:150])
        s=s.replace(a,b)
    rep("if (!gl || !gl.getExtension('OES_standard_derivatives')) return;", "if (!gl || !gl.getExtension('OES_standard_derivatives')) {window.__m3Early?.cancel();return;}")
    # Claim only after WebGL exists, once per document. Re-use the original
    # bytes and metadata for both normal and fallback paths.
    rep("const baseBytes=this.bin('base'), metadata=Promise.all([json(BASE+'blocks.json'),json('img/fields_ids.json')]);", """const early=epoch===1?window.__m3Early?.claim():null;
      this.m3EarlyClaim=!!early;this.m3EarlyRelease=early?.release||null;
      if(early){
        const p=early.bytes.catch(()=>fetch(BASE+'base.webp').then(r=>{if(!r.ok)throw Error('fields base');return r.arrayBuffer();}));
        this.bins.set('base',p);p.then(()=>mark('w-fb'),()=>this.bins.delete('base'));
        this.wkEarly=early.worker;
      }
      const baseBytes=this.bin('base'), metadata=Promise.all([
        early?early.blocks.catch(()=>json(BASE+'blocks.json')):json(BASE+'blocks.json'),
        early?early.ids.catch(()=>json('img/fields_ids.json')):json('img/fields_ids.json')]);""")
    # Use the same Worker for later atlas loads. The early helper uses negative
    # IDs via its own temporary listener; normal requests keep positive IDs.
    rep("const w = new Worker('js/fields-worker.js');","const w = this.wkEarly || new Worker('js/fields-worker.js');this.wkEarly=null;")
    rep("const m = ev.data, q = this.wkQ.get(m.id); if (!q) return;", "const m = ev.data, q = this.wkQ.get(m.id); if (!q) return;")
    rep("console.warn('fields base',e);this.ok=false;this.ready=false;", "early?.release();this.m3EarlyRelease=null;console.warn('fields base',e);this.ok=false;this.ready=false;")
    rep("if(!current())return;\n        this.have = new Set", "if(!current()){early?.release();return;}\n        this.have = new Set")
    rep("this.decode('base','b'+i,baseBytes,direct?BOOT_STRIP:STRIP).then(([rb,gi])=>{", """(early?early.take(i).then(([rb,gi])=>{
          if(direct&&rb.length===gi.length&&rb.every((p,i)=>p.width===2048&&p.height<=BOOT_STRIP&&p.height===gi[i].height))return [rb,gi];
          closeParts(rb);closeParts(gi);throw Error('early fallback strips');
        }).catch(e=>{mark('w-m3-fallback-'+i);if(!current())throw e;return this.decode('base','b'+i,baseBytes,direct?BOOT_STRIP:STRIP);}):this.decode('base','b'+i,baseBytes,direct?BOOT_STRIP:STRIP)).then(([rb,gi])=>{""")
    rep("if(decoded===2)hlGo();","if(decoded===2){this.m3EarlyRelease=null;hlGo();}")
    rep("e.preventDefault(); this.ok = false; this.ready = false; this.lost = true;", "e.preventDefault();this.m3EarlyRelease?.();this.m3EarlyRelease=null; this.ok = false; this.ready = false; this.lost = true;")
    rep("} catch (e) { console.warn('fields', e); this.ok = false; }", "} catch (e) { this.m3EarlyRelease?.();this.m3EarlyRelease=null;window.__m3Early?.cancel();console.warn('fields', e); this.ok = false; }")
    return s

def html(source: str, early=True, packed=True) -> str:
    if early:
        # Retain strict script-src 'self'. Move the existing preload hints
        # before a small same-origin script, avoiding duplicate fetches and
        # preserving the regular fallback on unsupported browsers.
        anchor='<link rel="stylesheet" href="css/dawn.css" fetchpriority="high">'
        assert source.count(anchor)==1
        hints=[]
        for url in ('img/fv4/base.webp','img/fv4/blocks.json','img/fields_ids.json'):
            line=f'<link rel="preload" href="{url}" as="fetch" crossorigin>'
            assert source.count(line)==1
            source=source.replace(line,'')
            hints.append(line)
        source=source.replace(anchor,'\n'.join(hints+['<script src="js/fields-early-m3.js"></script>',anchor]))
    if packed:
        source=source.replace('</head>','<link rel="preload" href="img/hl6-2048-packed-experiment.webp" as="fetch" crossorigin fetchpriority="low">\n</head>')
    return source

if __name__=='__main__':
    out=ROOT/'.baseline-out'/'m3';out.mkdir(parents=True,exist_ok=True)
    (out/'fields.js').write_text(render((ROOT/'js/fields.js').read_text()))
    (out/'index.html').write_text(html((ROOT/'index.html').read_text()))
