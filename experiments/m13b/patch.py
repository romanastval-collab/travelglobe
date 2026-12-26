"""M13b: remove duplicate startup work and per-comet frame strings; identical M13 visual values.
Applies only to M13-derived source. No changes to textures/shaders/splash or readiness.
"""
def once(s,a,b):
    assert s.count(a)==1,(a[:120],s.count(a))
    return s.replace(a,b)
def globe(s):
    s=once(s,"const M6_VISUAL_DEFAULT=typeof location!=='undefined'?new URLSearchParams(location.search).get('m6visual'):null;\nconst M10_VISUAL_DEFAULT=typeof location!=='undefined'&&new URLSearchParams(location.search).get('m10visual')==='1';","const M13_GLOBE_Q=typeof location!=='undefined'?new URLSearchParams(location.search):null;\nconst M6_VISUAL_DEFAULT=M13_GLOBE_Q?.get('m6visual')??null;\nconst M10_VISUAL_DEFAULT=M13_GLOBE_Q?.get('m10visual')==='1';")
    s=once(s,"let m10HaloStops=null;\nconst M13_GLOBE_Q=typeof location!=='undefined'?new URLSearchParams(location.search):null;","let m10HaloStops=null;")
    s=once(s,"const m13Flag=k=>M13_GLOBE_Q?.get(k)==='1'||M13_GLOBE_Q?.get('m13visual')==='1';","const M13_GLOBE_ALL=M13_GLOBE_Q?.get('m13visual')==='1';\nconst m13Flag=k=>M13_GLOBE_ALL||M13_GLOBE_Q?.get(k)==='1';")
    s=once(s,"const m13HaloCache=new Map();\nfunction m13HaloColors(hc){\n  let row=m13HaloCache.get(hc);if(row)return row;","let m13HaloCache;\nfunction m13HaloColors(hc){\n  m13HaloCache??=new Map();\n  let row=m13HaloCache.get(hc);if(row)return row;")
    s=once(s,"const M8_PERF_DEFAULT=typeof location!=='undefined'&&new URLSearchParams(location.search).get('m8perf')==='1';","const M8_PERF_DEFAULT=M13_GLOBE_Q?.get('m8perf')==='1';")
    s=once(s,"      m10HaloStops??=[0,.08,.2,.4,.65,.82,1].map(t=>[t,.46*(.76*Math.exp(-8.1*t)+.24*Math.exp(-2.4*t))*(1-t*t),.21*Math.exp(-12*t)]);\n      if(M13_GLOBE)for(const [t,col] of m13HaloColors(HC))g.addColorStop(t,col);\n      else for(const [t,al,tint] of m10HaloStops)g.addColorStop(t,rgba(mix(HC,'#D6E4FF',tint),al));","      if(M13_GLOBE)for(const [t,col] of m13HaloColors(HC))g.addColorStop(t,col);\n      else {\n        m10HaloStops??=[0,.08,.2,.4,.65,.82,1].map(t=>[t,.46*(.76*Math.exp(-8.1*t)+.24*Math.exp(-2.4*t))*(1-t*t),.21*Math.exp(-12*t)]);\n        for(const [t,al,tint] of m10HaloStops)g.addColorStop(t,rgba(mix(HC,'#D6E4FF',tint),al));\n      }")
    return s
def sky(s):
    s=once(s,"const defaultSkyB=typeof location!=='undefined'&&new URLSearchParams(location.search).get('m4sky')==='B';\n const m6Default=typeof location!=='undefined'?new URLSearchParams(location.search).get('m6visual'):null;\n const m10Default=typeof location!=='undefined'&&new URLSearchParams(location.search).get('m10visual')==='1';","const skyQ=typeof location!=='undefined'?new URLSearchParams(location.search):null;\n const defaultSkyB=skyQ?.get('m4sky')==='B';\n const m6Default=skyQ?.get('m6visual')??null;\n const m10Default=skyQ?.get('m10visual')==='1';")
    s=once(s,"const m13q=new URLSearchParams(location.search),m13All=m13q.get('m13visual')==='1';\n const m13Sky=m13All||m13q.get('m13sky')==='1',m13Comets=m13All||m13q.get('m13comets')==='1';\n // Immutable curve, same five stops and same 17 ribbon samples.\n const m13CometStops=[[0,.84],[.16,.54],[.42,.25],[.72,.035],[1,0]];","const m13All=skyQ?.get('m13visual')==='1';\n const m13Sky=m13All||skyQ?.get('m13sky')==='1',m13Comets=m13All||skyQ?.get('m13comets')==='1';")
    for flag in ['m11sky','m12fsky','m12gsky','m12jcomet']:
        s=once(s,"new URLSearchParams(location.search).get('"+flag+"')","skyQ?.get('"+flag+"')")
    s=once(s,"   const start=performance.now();\n   const head=m12fSky?","   // Exact existing strings, once per actual comet; no gradient allocations at boot.\n   const m13Trail=d&&m13Comets?[[0,.84],[.16,.54],[.42,.25],[.72,.035],[1,0]].map(([t,o])=>[t,'rgba('+color+','+o+')']):null;\n   const m13Glow=m13Trail?['rgba('+color+',0.6)','rgba('+color+',0)']:null;\n   const start=performance.now();\n   const head=m12fSky?")
    s=once(s,"glow.addColorStop(0,'rgba('+color+','+(d?.60:.68)+')');glow.addColorStop(1,'rgba('+color+',0)');","glow.addColorStop(0,m13Glow?m13Glow[0]:'rgba('+color+','+(d?.60:.68)+')');glow.addColorStop(1,m13Glow?m13Glow[1]:'rgba('+color+',0)');")
    s=once(s,"for(const [t,o] of (d?(m13Comets?m13CometStops:[[0,.84],[.16,.49],[.42,.22],[.72,.045],[1,0]]):m6C()?[[0,.78],[.16,.52],[.42,.26],[.72,.055],[1,0]]:[[0,.83],[.27,.45],[.72,.1],[1,0]]))grad.addColorStop(t,'rgba('+color+','+o+')');","if(m13Trail)for(const [t,col] of m13Trail)grad.addColorStop(t,col);\n       else for(const [t,o] of (d?[[0,.84],[.16,.49],[.42,.22],[.72,.045],[1,0]]:m6C()?[[0,.78],[.16,.52],[.42,.26],[.72,.055],[1,0]]:[[0,.83],[.27,.45],[.72,.1],[1,0]]))grad.addColorStop(t,'rgba('+color+','+o+')');")
    return s
def app(s):
    return once(s,"const m13RouteQ=new URLSearchParams(location.search),m13RouteAll=m13RouteQ.get('m13visual')==='1';","const m13RouteQ=ARTQ,m13RouteAll=m13RouteQ.get('m13visual')==='1';")
FILES={'js/globe.js':globe,'js/sky401.js':sky,'js/app.js':app}
