"""M13c isolated candidate; no changes to shader/texture bytes, CSS or timing.
Apply after M13b transforms (exact anchors). No new textures, workers or caches.
"""
def once(s,a,b):
    if s.count(a)!=1: raise ValueError(f'anchor {a[:100]!r}: {s.count(a)}')
    return s.replace(a,b)

def index(s):
    # Explicit module graph hint before parser-blocking early worker script.
    s=once(s,'<link rel="preload" href="img/fv4/base.webp" as="fetch" crossorigin>',
             '<link rel="preload" href="img/fv4/base.webp" as="fetch" crossorigin fetchpriority="high">')
    return once(s,'<script src="js/fields-early-m3.js"></script>',
                '<link rel="modulepreload" href="js/fields.js">\n<script src="js/fields-early-m3.js"></script>')

def early(s):
    # Cold native path only. Blob snapshots the verified ranges of the original
    # (potentially partially filled) pack. Never snapshot the unfinished half.
    s=once(s,"const parts=[{buf:buf.slice(e[0],e[0]+e[1]),w:2048,h:2048},{buf:buf.slice(e[2],e[2]+e[3]),w:2048,h:2048}];",
      """const blobRoute=m12g&&coldNative&&!stream&&typeof Blob==='function';
    const part=k=>blobRoute?{blob:new Blob([new Uint8Array(buf,e[k],e[k+1])],{type:'image/webp'}),w:2048,h:2048}:{buf:buf.slice(e[k],e[k]+e[k+1]),w:2048,h:2048};
    const parts=[part(0),part(2)];""")
    s=once(s,"parts.map(p=>p.buf));mark('post-'+i);",
             "parts.filter(p=>p.buf instanceof ArrayBuffer).map(p=>p.buf));if(blobRoute)mark('m13c-base-blob-'+i);mark('post-'+i);")
    # Keep packed relief below high-priority base, but don't leave it at low
    # priority behind noncritical requests on fresh native documents.
    return once(s,"const raw=fetch('img/hl6-2048-packed-experiment.webp',{priority:'low'})",
                 "const raw=fetch('img/hl6-2048-packed-experiment.webp',{priority:coldNative?'auto':'low'})")

def fields(s):
    s=once(s,'const current=()=>this.initEpoch===epoch&&this.ok&&!this.m12hLost;',
             'const current=()=>this.initEpoch===epoch&&this.ok&&!this.m12hLost&&!gl.isContextLost();')
    s=once(s,"return (bytes||this.bin(fn)).then(buf => this.bitmaps(() => [{ buf: buf.slice(e[0], e[0] + e[1]), w: 2048, h: 2048 }, { buf: buf.slice(e[2], e[2] + e[3]), w: 2048, h: 2048 }],strip));",
      """return (bytes||this.bin(fn)).then(buf => this.bitmaps(() => {
      const blobRoute=fn==='base'&&typeof Blob==='function'&&e.length===4&&e.every(Number.isSafeInteger)&&
        [0,2].every(k=>e[k]>=0&&e[k+1]>0&&e[k]+e[k+1]<=buf.byteLength);
      const part=k=>blobRoute?{blob:new Blob([new Uint8Array(buf,e[k],e[k+1])],{type:'image/webp'}),w:2048,h:2048}:{buf:buf.slice(e[k],e[k]+e[k+1]),w:2048,h:2048};
      return [part(0),part(2)];
    },strip));""")
    s=once(s,"parts.length===1&&parts[0].blob instanceof Blob?[]:parts.map(p=>p.buf)",
             "parts.filter(p=>p.buf instanceof ArrayBuffer).map(p=>p.buf)")
    # A worker that reported an error is not usable. Terminate it and only try
    # a new Worker on a later context generation; same-generation fallback stays.
    s=once(s,"this.wk=null;for(const q of jobs.values())q.rej(Error('worker'));jobs.clear();};",
             "this.wk=null;for(const q of jobs.values())q.rej(Error('worker'));jobs.clear();try{w.terminate();}catch{};};")
    s=once(s,"this.lutKey = ''; this.lutPrev = null; this._st = null; this.baseGen = [0, 0]; this.obGen = 0; this.shown = false; this.gen++;",
             "this.lutKey = ''; this.lutPrev = null; this._st = null; this.baseGen = [0, 0]; this.obGen = 0; this.shown = false; this.gen++;\n    if(this.m12gRecovery&&this.wk===null)this.wk=undefined;")
    # No extra GL check on ordinary steady frames with no upload work.
    s=once(s,"if (!this.jobs.length) return;\n    // v298",
             "if (!this.jobs.length) return;\n    if(this.m12hLifecycle&&(!this.ok||this.m12hLost||this.gl.isContextLost()))return;\n    // v298")
    s=once(s,"this.strip(j);\n      if(q)",
             "this.strip(j);\n      // A context can be lost synchronously inside a transfer. Never publish\n      // a completion for that generation; the loss event closes remaining parts.\n      if(this.m12hLifecycle&&this.gl.isContextLost())return;\n      if(q)")
    # Use existing context-local uniform cache for remaining non-camera uniforms.
    # No changes to shader source, values, update ordering or program.
    for name,args,n in [('uLt','this.lightsOn ? 1 : 0',1),('uLtP','this.ltP[0], this.ltP[1], this.ltP[2], this.ltP[3]',4),('uBk','sm(1.35, 2.6, g.k)',1),('uBx','bMix.bx',1),('uCo','0.5 + 0.5 * sm(1.4, 3, g.k)',1)]:
        call=f'gl.uniform{n}f(u.{name}, {args})'
        s=once(s,call,f'(this.m12fUniforms?this.m12fSetUniform(u.{name},{n}, {args}):{call})')
    return s
FILES={'index.html':index,'js/fields-early-m3.js':early,'js/fields.js':fields}


def fields_guard(s):
    s=once(s,'const current=()=>this.initEpoch===epoch&&this.ok&&!this.m12hLost;',
             'const current=()=>this.initEpoch===epoch&&this.ok&&!this.m12hLost&&!gl.isContextLost();')
    s=once(s,"this.wk=null;for(const q of jobs.values())q.rej(Error('worker'));jobs.clear();};",
             "this.wk=null;for(const q of jobs.values())q.rej(Error('worker'));jobs.clear();try{w.terminate();}catch{};};")
    s=once(s,"this.lutKey = ''; this.lutPrev = null; this._st = null; this.baseGen = [0, 0]; this.obGen = 0; this.shown = false; this.gen++;",
             "this.lutKey = ''; this.lutPrev = null; this._st = null; this.baseGen = [0, 0]; this.obGen = 0; this.shown = false; this.gen++;\n    if(this.m12gRecovery&&this.wk===null)this.wk=undefined;")
    s=once(s,"if (!this.jobs.length) return;\n    // v298",
             "if (!this.jobs.length) return;\n    if(this.m12hLifecycle&&(!this.ok||this.m12hLost||this.gl.isContextLost()))return;\n    // v298")
    s=once(s,"this.strip(j);\n      if(q)",
             "this.strip(j);\n      // A context can be lost synchronously inside a transfer. Never publish\n      // a completion for that generation; the loss event closes remaining parts.\n      if(this.m12hLifecycle&&this.gl.isContextLost())return;\n      if(q)")
    return s
